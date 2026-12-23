#include "pdf_engine.h"

#include <algorithm>
#include <cmath>
#include <filesystem>

PdfEngine::PdfEngine() = default;

PdfEngine::~PdfEngine() {
    shutdown();
}

bool PdfEngine::init(ID3D11Device* device) {
    device_ = device;
    // Enforce the 32 MB MuPDF internal store cache limit.
    ctx_ = fz_new_context(nullptr, nullptr, kMuPdfCacheBytes);
    if (!ctx_) return false;

    fz_try(ctx_) {
        fz_register_document_handlers(ctx_);
    } fz_catch(ctx_) {
        fz_drop_context(ctx_);
        ctx_ = nullptr;
        return false;
    }
    return true;
}

void PdfEngine::shutdown() {
    close_document();
    if (ctx_) {
        fz_drop_context(ctx_);
        ctx_ = nullptr;
    }
    device_ = nullptr;
}

void PdfEngine::release_entry(PageEntry& entry) {
    if (entry.srv) {
        entry.srv->Release();
        entry.srv = nullptr;
    }
    entry.width = 0;
    entry.height = 0;
    entry.rendered_zoom = 0.0f;
}

void PdfEngine::close_document() {
    for (auto& [_, entry] : page_cache_) release_entry(entry);
    page_cache_.clear();

    for (auto& [_, entry] : thumb_cache_) release_entry(entry);
    thumb_cache_.clear();

    page_metrics_.clear();
    outline_.clear();
    page_count_ = 0;
    file_path_.clear();
    display_name_.clear();

    if (doc_ && ctx_) {
        fz_drop_document(ctx_, doc_);
        doc_ = nullptr;
    }
}

bool PdfEngine::open_file(const std::string& path) {
    if (!ctx_ || !device_) return false;
    close_document();

    fz_try(ctx_) {
        doc_ = fz_open_document(ctx_, path.c_str());
        page_count_ = fz_count_pages(ctx_, doc_);
        page_metrics_.reserve(static_cast<size_t>(page_count_));

        // Pre-read page bounding boxes without rasterizing pixel data.
        for (int i = 0; i < page_count_; ++i) {
            fz_page* p = fz_load_page(ctx_, doc_, i);
            fz_rect bounds = fz_bound_page(ctx_, p);
            page_metrics_.push_back({
                std::max(1.0f, bounds.x1 - bounds.x0),
                std::max(1.0f, bounds.y1 - bounds.y0),
            });
            fz_drop_page(ctx_, p);
        }

        fz_outline* raw_outline = fz_load_outline(ctx_, doc_);
        if (raw_outline) {
            load_outline_recursive(raw_outline, 0);
            fz_drop_outline(ctx_, raw_outline);
        }
    } fz_catch(ctx_) {
        close_document();
        return false;
    }

    file_path_ = path;
    display_name_ = std::filesystem::path(path).filename().string();
    target_zoom_ = 1.0f;
    committed_zoom_ = 1.0f;
    zoom_dirty_ = false;
    return page_count_ > 0;
}

void PdfEngine::load_outline_recursive(fz_outline* node, int depth) {
    while (node) {
        int page = fz_page_number_from_location(ctx_, doc_, node->page);
        if (page >= 0 && page < page_count_) {
            outline_.push_back({ node->title ? node->title : "Untitled", page, depth });
        }
        if (node->down) {
            load_outline_recursive(node->down, depth + 1);
        }
        node = node->next;
    }
}

void PdfEngine::request_zoom(float zoom) {
    float clamped = std::clamp(zoom, 0.5f, 3.0f);
    if (std::fabs(clamped - target_zoom_) < 0.005f) return;
    target_zoom_ = clamped;
    zoom_dirty_ = true;
    last_zoom_change_ = std::chrono::steady_clock::now();
}

ID3D11ShaderResourceView* PdfEngine::rasterize_page(int page, float scale, int* out_w, int* out_h) {
    if (!ctx_ || !doc_ || !device_ || page < 0 || page >= page_count_) return nullptr;

    fz_pixmap* pix = nullptr;
    ID3D11ShaderResourceView* srv = nullptr;
    fz_var(pix);

    fz_try(ctx_) {
        // 1. Render PDF page to RGBA pixmap (alpha=1 avoids a second conversion buffer).
        fz_matrix ctm = fz_scale(scale, scale);
        pix = fz_new_pixmap_from_page_number(ctx_, doc_, page, ctm, fz_device_rgb(ctx_), 1);

        int w = fz_pixmap_width(ctx_, pix);
        int h = fz_pixmap_height(ctx_, pix);
        *out_w = w;
        *out_h = h;

        // 2. Upload pixels directly into a GPU shader resource texture.
        D3D11_TEXTURE2D_DESC desc = {};
        desc.Width = static_cast<UINT>(w);
        desc.Height = static_cast<UINT>(h);
        desc.MipLevels = 1;
        desc.ArraySize = 1;
        desc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        desc.SampleDesc.Count = 1;
        desc.Usage = D3D11_USAGE_IMMUTABLE;
        desc.BindFlags = D3D11_BIND_SHADER_RESOURCE;

        D3D11_SUBRESOURCE_DATA init_data = {};
        init_data.pSysMem = fz_pixmap_samples(ctx_, pix);
        init_data.SysMemPitch = static_cast<UINT>(fz_pixmap_stride(ctx_, pix));

        ID3D11Texture2D* tex = nullptr;
        if (SUCCEEDED(device_->CreateTexture2D(&desc, &init_data, &tex))) {
            device_->CreateShaderResourceView(tex, nullptr, &srv);
            tex->Release();
        }
    }
    fz_always(ctx_) {
        // Always release CPU pixmap right after GPU upload to keep RAM flat.
        fz_drop_pixmap(ctx_, pix);
    }
    fz_catch(ctx_) {
        fz_report_error(ctx_);
        srv = nullptr;
    }

    return srv;
}

void PdfEngine::update_visible_window(int first_visible, int last_visible) {
    if (!doc_ || page_count_ <= 0) return;

    // Wait until zooming pauses for kZoomDebounceMs before re-rasterizing pages.
    if (zoom_dirty_) {
        auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(
            std::chrono::steady_clock::now() - last_zoom_change_
        ).count();
        if (elapsed >= kZoomDebounceMs) {
            committed_zoom_ = target_zoom_;
            zoom_dirty_ = false;
        }
    }

    int start = std::max(0, first_visible - kPaddingPages);
    int end = std::min(page_count_ - 1, last_visible + kPaddingPages);

    prune_textures(first_visible, last_visible);

    for (int p = start; p <= end; ++p) {
        auto it = page_cache_.find(p);
        bool needs_render = (it == page_cache_.end());
        if (!needs_render && !zoom_dirty_) {
            needs_render = std::fabs(it->second.rendered_zoom - committed_zoom_) > 0.01f;
        }

        if (needs_render) {
            // Release old COM SRV BEFORE creating the replacement texture.
            if (it != page_cache_.end()) {
                release_entry(it->second);
            }
            int w = 0, h = 0;
            ID3D11ShaderResourceView* srv = rasterize_page(p, committed_zoom_, &w, &h);
            if (srv) {
                page_cache_[p] = { srv, w, h, committed_zoom_ };
            }
        }
    }
}

void PdfEngine::prune_textures(int first_visible, int last_visible) {
    int keep_min = std::max(0, first_visible - kPaddingPages);
    int keep_max = std::min(page_count_ - 1, last_visible + kPaddingPages);

    for (auto it = page_cache_.begin(); it != page_cache_.end(); ) {
        if (it->first < keep_min || it->first > keep_max) {
            release_entry(it->second);
            it = page_cache_.erase(it);
        } else {
            ++it;
        }
    }
}

void PdfEngine::prune_thumbnails(int first_thumb, int last_thumb) {
    int keep_min = std::max(0, first_thumb - 4);
    int keep_max = std::min(page_count_ - 1, last_thumb + 4);

    for (auto it = thumb_cache_.begin(); it != thumb_cache_.end(); ) {
        if (it->first < keep_min || it->first > keep_max) {
            release_entry(it->second);
            it = thumb_cache_.erase(it);
        } else {
            ++it;
        }
    }
}

const PageEntry* PdfEngine::get_page_texture(int page) const {
    auto it = page_cache_.find(page);
    return (it != page_cache_.end() && it->second.srv) ? &it->second : nullptr;
}

const PageEntry* PdfEngine::get_or_render_thumbnail(int page, int thumb_width_px) {
    if (!doc_ || page < 0 || page >= page_count_) return nullptr;
    auto it = thumb_cache_.find(page);
    if (it != thumb_cache_.end() && it->second.srv) return &it->second;

    float scale = static_cast<float>(thumb_width_px) / page_metrics_[page].width_pt;
    int w = 0, h = 0;
    ID3D11ShaderResourceView* srv = rasterize_page(page, scale, &w, &h);
    if (!srv) return nullptr;

    auto [inserted, _] = thumb_cache_.emplace(page, PageEntry{ srv, w, h, scale });
    return &inserted->second;
}

float PdfEngine::estimated_vram_mb() const {
    size_t bytes = 0;
    for (const auto& [_, e] : page_cache_) bytes += static_cast<size_t>(e.width) * e.height * 4;
    for (const auto& [_, e] : thumb_cache_) bytes += static_cast<size_t>(e.width) * e.height * 4;
    return static_cast<float>(bytes) / (1024.0f * 1024.0f);
}

std::vector<SearchMatch> PdfEngine::search_document(const std::string& query, int max_hits) const {
    std::vector<SearchMatch> results;
    if (!ctx_ || !doc_ || query.empty() || page_count_ <= 0 || max_hits <= 0) {
        return results;
    }

    std::vector<fz_quad> hit_quads(64);
    for (int p = 0; p < page_count_ && static_cast<int>(results.size()) < max_hits; ++p) {
        fz_stext_page* stext = nullptr;
        fz_var(stext);
        fz_try(ctx_) {
            stext = fz_new_stext_page_from_page_number(ctx_, doc_, p, nullptr);
            int remaining = max_hits - static_cast<int>(results.size());
            int cap = std::min(static_cast<int>(hit_quads.size()), remaining);
            int count = fz_search_stext_page(ctx_, stext, query.c_str(), nullptr, hit_quads.data(), cap);
            for (int i = 0; i < count; ++i) {
                fz_rect r = fz_rect_from_quad(hit_quads[static_cast<size_t>(i)]);
                results.push_back({ p, r.x0, r.y0, r.x1, r.y1 });
            }
        }
        fz_always(ctx_) {
            fz_drop_stext_page(ctx_, stext);
        }
        fz_catch(ctx_) {
            // Skip unreadable pages cleanly without aborting search.
        }
    }
    return results;
}

std::string PdfEngine::extract_page_text(int page) const {
    if (!ctx_ || !doc_ || page < 0 || page >= page_count_) return {};

    std::string out;
    fz_stext_page* stext = nullptr;
    fz_buffer* buf = nullptr;
    fz_var(stext);
    fz_var(buf);

    fz_try(ctx_) {
        stext = fz_new_stext_page_from_page_number(ctx_, doc_, page, nullptr);
        buf = fz_new_buffer(ctx_, 1024);

        for (fz_stext_block* block = stext->first_block; block; block = block->next) {
            if (block->type != FZ_STEXT_BLOCK_TEXT) continue;
            for (fz_stext_line* line = block->u.t.first_line; line; line = line->next) {
                for (fz_stext_char* ch = line->first_char; ch; ch = ch->next) {
                    fz_append_rune(ctx_, buf, ch->c);
                }
                fz_append_byte(ctx_, buf, '\n');
            }
            fz_append_byte(ctx_, buf, '\n');
        }

        const char* data = fz_string_from_buffer(ctx_, buf);
        if (data) out.assign(data);
    }
    fz_always(ctx_) {
        fz_drop_buffer(ctx_, buf);
        fz_drop_stext_page(ctx_, stext);
    }
    fz_catch(ctx_) {
        out.clear();
    }
    return out;
}

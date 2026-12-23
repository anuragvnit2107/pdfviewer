#pragma once

#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif

#include <d3d11.h>
#include <mupdf/fitz.h>

#include <chrono>
#include <string>
#include <unordered_map>
#include <vector>

struct PageEntry {
    ID3D11ShaderResourceView* srv = nullptr;
    int width = 0;
    int height = 0;
    float rendered_zoom = 0.0f;
};

struct PageMetrics {
    float width_pt = 612.0f;
    float height_pt = 792.0f;
};

struct OutlineItem {
    std::string title;
    int page = 0; // 0-indexed
    int depth = 0;
};

struct SearchMatch {
    int page = 0;        // 0-indexed
    float x0 = 0.0f;     // PDF page coordinates (pt)
    float y0 = 0.0f;
    float x1 = 0.0f;
    float y1 = 0.0f;
};

class PdfEngine {
public:
    static constexpr size_t kMuPdfCacheBytes = 32u * 1024u * 1024u; // 32 MB store limit
    static constexpr int kPaddingPages = 1;                         // visible +/- 1
    static constexpr int kZoomDebounceMs = 160;                     // re-render after zoom stops

    PdfEngine();
    ~PdfEngine();

    bool init(ID3D11Device* device);
    void shutdown();

    bool open_file(const std::string& path);
    void close_document();

    bool is_open() const { return doc_ != nullptr; }
    int page_count() const { return page_count_; }
    const std::string& file_path() const { return file_path_; }
    const std::string& display_name() const { return display_name_; }
    const std::vector<OutlineItem>& outline() const { return outline_; }
    const PageMetrics& metrics(int page) const { return page_metrics_[page]; }

    // Called when zoom changes; texture rasterization waits until zooming settles.
    void request_zoom(float zoom);
    float target_zoom() const { return target_zoom_; }
    float committed_zoom() const { return committed_zoom_; }

    // Call once per frame with the current visible page range [first, last].
    void update_visible_window(int first_visible, int last_visible);

    // Returns nullptr if page is not currently rendered in the DX11 cache.
    const PageEntry* get_page_texture(int page) const;
    const PageEntry* get_or_render_thumbnail(int page, int thumb_width_px = 136);

    // Evict textures outside [first_visible - 1, last_visible + 1].
    void prune_textures(int first_visible, int last_visible);
    void prune_thumbnails(int first_thumb, int last_thumb);

    // Full-document text search and UTF-8 page text extraction (for select & copy).
    std::vector<SearchMatch> search_document(const std::string& query, int max_hits = 500) const;
    std::string extract_page_text(int page) const;

    size_t cached_page_count() const { return page_cache_.size(); }
    float estimated_vram_mb() const;

private:
    ID3D11ShaderResourceView* rasterize_page(int page, float scale, int* out_w, int* out_h);
    void release_entry(PageEntry& entry);
    void load_outline_recursive(fz_outline* node, int depth);

    fz_context* ctx_ = nullptr;
    fz_document* doc_ = nullptr;
    ID3D11Device* device_ = nullptr;

    std::string file_path_;
    std::string display_name_;
    int page_count_ = 0;

    std::vector<PageMetrics> page_metrics_;
    std::vector<OutlineItem> outline_;

    std::unordered_map<int, PageEntry> page_cache_;
    std::unordered_map<int, PageEntry> thumb_cache_;

    float target_zoom_ = 1.0f;
    float committed_zoom_ = 1.0f;
    bool zoom_dirty_ = false;
    std::chrono::steady_clock::time_point last_zoom_change_{};
};

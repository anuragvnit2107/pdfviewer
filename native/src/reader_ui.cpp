#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif

#include "reader_ui.h"

#include <windows.h>
#include <commdlg.h>
#include <shellapi.h>

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>

static std::filesystem::path get_state_file_path() {
    wchar_t local_app_data[MAX_PATH] = {};
    DWORD len = GetEnvironmentVariableW(L"LOCALAPPDATA", local_app_data, MAX_PATH);
    if (len > 0 && len < MAX_PATH) {
        std::filesystem::path dir = std::filesystem::path(local_app_data) / L"PDFViewer";
        std::error_code ec;
        std::filesystem::create_directories(dir, ec);
        return dir / L"last_page.ini";
    }
    return std::filesystem::path("last_page.ini");
}

static void draw_dashed_rounded_rect(ImDrawList* dl, ImVec2 a, ImVec2 b, float r, ImU32 col,
                                     float thickness = 1.5f, float dash = 6.0f, float gap = 5.0f) {
    // Top & bottom straight edges
    for (float x = a.x + r; x < b.x - r; x += dash + gap) {
        float x2 = std::min(x + dash, b.x - r);
        dl->AddLine(ImVec2(x, a.y), ImVec2(x2, a.y), col, thickness);
        dl->AddLine(ImVec2(x, b.y), ImVec2(x2, b.y), col, thickness);
    }
    // Left & right straight edges
    for (float y = a.y + r; y < b.y - r; y += dash + gap) {
        float y2 = std::min(y + dash, b.y - r);
        dl->AddLine(ImVec2(a.x, y), ImVec2(a.x, y2), col, thickness);
        dl->AddLine(ImVec2(b.x, y), ImVec2(b.x, y2), col, thickness);
    }
    // 4 rounded corners (short solid arcs)
    const float pi = 3.14159265f;
    dl->PathArcTo(ImVec2(a.x + r, a.y + r), r, pi, pi * 1.5f, 8);
    dl->PathStroke(col, 0, thickness);
    dl->PathArcTo(ImVec2(b.x - r, a.y + r), r, pi * 1.5f, pi * 2.0f, 8);
    dl->PathStroke(col, 0, thickness);
    dl->PathArcTo(ImVec2(b.x - r, b.y - r), r, 0.0f, pi * 0.5f, 8);
    dl->PathStroke(col, 0, thickness);
    dl->PathArcTo(ImVec2(a.x + r, b.y - r), r, pi * 0.5f, pi, 8);
    dl->PathStroke(col, 0, thickness);
}

static void draw_accent_gradient_strip(ImDrawList* dl, ImVec2 a, ImVec2 b, const ReaderPalette& p) {
    if (!p.has_accent_line) return;
    float mid_x = (a.x + b.x) * 0.5f;
    ImU32 c0 = ImGui::ColorConvertFloat4ToU32(p.accent_grad_start);
    ImU32 c1 = ImGui::ColorConvertFloat4ToU32(p.accent_grad_mid);
    ImU32 c2 = ImGui::ColorConvertFloat4ToU32(p.accent_grad_end);
    dl->AddRectFilledMultiColor(a, ImVec2(mid_x, b.y), c0, c1, c1, c0);
    dl->AddRectFilledMultiColor(ImVec2(mid_x, a.y), b, c1, c2, c2, c1);
}

ReaderUI::ReaderUI(PdfEngine& engine, HWND hwnd)
    : engine_(engine), hwnd_(hwnd) {
    load_state();
}

void ReaderUI::set_fonts(ImFont* regular, ImFont* bold, ImFont* small_font) {
    font_regular_ = regular;
    font_bold_ = bold;
    font_small_ = small_font;
}

void ReaderUI::apply_theme() {
    apply_pdf_viewer_style(theme_, dark_mode_, dpi_scale_);
    if (sync_titlebar_) sync_titlebar_(dark_mode_);
}

void ReaderUI::load_state() {
    std::ifstream in(get_state_file_path());
    if (!in) return;

    std::string line;
    while (std::getline(in, line)) {
        if (line.empty()) continue;
        size_t eq = line.find('=');
        if (eq != std::string::npos) {
            std::string key = line.substr(0, eq);
            std::string val = line.substr(eq + 1);
            if (key == "dark_mode") dark_mode_ = (std::atoi(val.c_str()) != 0);
            else if (key == "theme") {
                int t = std::clamp(std::atoi(val.c_str()), 0, 3);
                theme_ = static_cast<AppTheme>(t);
            } else if (key == "last_file") {
                last_file_path_ = val;
            } else if (key == "last_page") {
                last_file_page_ = std::max(1, std::atoi(val.c_str()));
            }
        } else {
            // Backwards compatibility with older space-separated ini format
            std::istringstream iss(line);
            std::string key;
            int value = 0;
            if (iss >> key >> value) {
                if (key == "dark_mode") dark_mode_ = (value != 0);
                else if (key == "last_page") last_file_page_ = std::max(1, value);
            }
        }
    }
}

void ReaderUI::save_state() const {
    std::ofstream out(get_state_file_path());
    if (!out) return;
    out << "dark_mode=" << (dark_mode_ ? 1 : 0) << "\n";
    out << "theme=" << static_cast<int>(theme_) << "\n";
    if (engine_.is_open()) {
        out << "last_file=" << engine_.file_path() << "\n";
        out << "last_page=" << current_page_ << "\n";
    } else if (!last_file_path_.empty()) {
        out << "last_file=" << last_file_path_ << "\n";
        out << "last_page=" << last_file_page_ << "\n";
    }
}

void ReaderUI::open_file_dialog() {
    wchar_t file_buf[MAX_PATH] = {};
    OPENFILENAMEW ofn = {};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = hwnd_;
    ofn.lpstrFilter = L"PDF Documents (*.pdf)\0*.pdf\0All Files (*.*)\0*.*\0";
    ofn.lpstrFile = file_buf;
    ofn.nMaxFile = MAX_PATH;
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;

    if (GetOpenFileNameW(&ofn)) {
        char utf8[MAX_PATH * 3] = {};
        WideCharToMultiByte(CP_UTF8, 0, file_buf, -1, utf8, sizeof(utf8), nullptr, nullptr);
        on_file_dropped(utf8);
    }
}

void ReaderUI::on_file_dropped(const std::string& path) {
    if (engine_.open_file(path)) {
        // Restore remembered page when reopening the same PDF.
        int start_page = 1;
        if (!last_file_path_.empty() && last_file_path_ == path) {
            start_page = std::clamp(last_file_page_, 1, engine_.page_count());
        }
        last_file_path_ = path;
        last_file_page_ = start_page;

        current_page_ = start_page;
        sidebar_open_ = true;
        search_matches_.clear();
        active_match_idx_ = -1;
        page_text_buf_.clear();
        std::snprintf(page_input_buf_, sizeof(page_input_buf_), "%d", current_page_);
        pending_scroll_page_ = start_page;
        save_state();

        if (hwnd_) {
            std::string title_utf8 = engine_.display_name() + " - PDF VIEWER";
            int wlen = MultiByteToWideChar(CP_UTF8, 0, title_utf8.c_str(), -1, nullptr, 0);
            if (wlen > 0) {
                std::wstring title_w(static_cast<size_t>(wlen), L'\0');
                MultiByteToWideChar(CP_UTF8, 0, title_utf8.c_str(), -1, title_w.data(), wlen);
                SetWindowTextW(hwnd_, title_w.c_str());
            }
        }
    }
}

void ReaderUI::jump_to_page(int page_1_based) {
    if (!engine_.is_open()) return;
    current_page_ = std::clamp(page_1_based, 1, engine_.page_count());
    last_file_page_ = current_page_;
    std::snprintf(page_input_buf_, sizeof(page_input_buf_), "%d", current_page_);
    pending_scroll_page_ = current_page_;
}

void ReaderUI::draw_vector_icon(ImDrawList* dl, VectorIcon icon, ImVec2 c, float r, ImU32 col) {
    const float t = std::max(1.3f, px(1.5f));
    switch (icon) {
        case VectorIcon::Sidebar: {
            dl->AddRect(ImVec2(c.x - r, c.y - r * 0.78f), ImVec2(c.x + r, c.y + r * 0.78f), col, px(2.2f), 0, t);
            dl->AddLine(ImVec2(c.x - r * 0.35f, c.y - r * 0.78f), ImVec2(c.x - r * 0.35f, c.y + r * 0.78f), col, t);
            break;
        }
        case VectorIcon::OpenFile: {
            // Clean document with folded corner + small plus
            ImVec2 pts[5] = {
                { c.x - r * 0.72f, c.y - r * 0.90f },
                { c.x + r * 0.22f, c.y - r * 0.90f },
                { c.x + r * 0.72f, c.y - r * 0.40f },
                { c.x + r * 0.72f, c.y + r * 0.90f },
                { c.x - r * 0.72f, c.y + r * 0.90f }
            };
            dl->AddPolyline(pts, 5, col, ImDrawFlags_Closed, t);
            dl->AddLine(ImVec2(c.x + r * 0.22f, c.y - r * 0.90f), ImVec2(c.x + r * 0.22f, c.y - r * 0.40f), col, t);
            dl->AddLine(ImVec2(c.x + r * 0.22f, c.y - r * 0.40f), ImVec2(c.x + r * 0.72f, c.y - r * 0.40f), col, t);
            // Plus sign
            dl->AddLine(ImVec2(c.x - r * 0.32f, c.y + r * 0.26f), ImVec2(c.x + r * 0.32f, c.y + r * 0.26f), col, t);
            dl->AddLine(ImVec2(c.x, c.y - r * 0.06f), ImVec2(c.x, c.y + r * 0.58f), col, t);
            break;
        }
        case VectorIcon::Search: {
            float cr = r * 0.60f;
            ImVec2 cc(c.x - r * 0.16f, c.y - r * 0.16f);
            dl->AddCircle(cc, cr, col, 20, t);
            dl->AddLine(ImVec2(cc.x + cr * 0.72f, cc.y + cr * 0.72f), ImVec2(c.x + r * 0.85f, c.y + r * 0.85f), col, t * 1.15f);
            break;
        }
        case VectorIcon::Copy: {
            dl->AddRect(ImVec2(c.x - r * 0.35f, c.y - r * 0.45f), ImVec2(c.x + r * 0.80f, c.y + r * 0.85f), col, px(2.0f), 0, t);
            ImVec2 back[3] = {
                { c.x + r * 0.35f, c.y - r * 0.80f },
                { c.x - r * 0.80f, c.y - r * 0.80f },
                { c.x - r * 0.80f, c.y + r * 0.40f }
            };
            dl->AddPolyline(back, 3, col, 0, t);
            break;
        }
        case VectorIcon::Moon: {
            const float pi = 3.14159265f;
            dl->PathArcTo(ImVec2(c.x + r * 0.05f, c.y), r * 0.78f, pi * 0.25f, pi * 1.75f, 20);
            dl->PathStroke(col, 0, t);
            dl->PathArcTo(ImVec2(c.x + r * 0.45f, c.y - r * 0.18f), r * 0.62f, pi * 0.42f, pi * 1.48f, 18);
            dl->PathStroke(col, 0, t);
            break;
        }
        case VectorIcon::Sun: {
            dl->AddCircle(c, r * 0.42f, col, 16, t);
            const float pi = 3.14159265f;
            for (int i = 0; i < 8; ++i) {
                float a = i * (pi * 0.25f);
                dl->AddLine(
                    ImVec2(c.x + std::cos(a) * r * 0.68f, c.y + std::sin(a) * r * 0.68f),
                    ImVec2(c.x + std::cos(a) * r * 0.96f, c.y + std::sin(a) * r * 0.96f),
                    col, t);
            }
            break;
        }
        case VectorIcon::Eye: {
            ImVec2 left(c.x - r, c.y);
            ImVec2 right(c.x + r, c.y);
            dl->AddBezierCubic(left, ImVec2(c.x - r * 0.45f, c.y - r * 0.85f),
                               ImVec2(c.x + r * 0.45f, c.y - r * 0.85f), right, col, t, 16);
            dl->AddBezierCubic(left, ImVec2(c.x - r * 0.45f, c.y + r * 0.85f),
                               ImVec2(c.x + r * 0.45f, c.y + r * 0.85f), right, col, t, 16);
            dl->AddCircleFilled(c, r * 0.28f, col, 14);
            break;
        }
        case VectorIcon::Settings: {
            dl->AddCircle(c, r * 0.36f, col, 16, t);
            dl->AddCircle(c, r * 0.68f, col, 16, t * 0.9f);
            const float pi = 3.14159265f;
            for (int i = 0; i < 8; ++i) {
                float a = i * (pi * 0.25f);
                dl->AddLine(
                    ImVec2(c.x + std::cos(a) * r * 0.68f, c.y + std::sin(a) * r * 0.68f),
                    ImVec2(c.x + std::cos(a) * r * 0.96f, c.y + std::sin(a) * r * 0.96f),
                    col, t * 1.15f);
            }
            break;
        }
        case VectorIcon::Grid: {
            float g = r * 0.16f;
            float s = r * 0.68f;
            dl->AddRect(ImVec2(c.x - s, c.y - s), ImVec2(c.x - g, c.y - g), col, px(1.5f), 0, t);
            dl->AddRect(ImVec2(c.x + g, c.y - s), ImVec2(c.x + s, c.y - g), col, px(1.5f), 0, t);
            dl->AddRect(ImVec2(c.x - s, c.y + g), ImVec2(c.x - g, c.y + s), col, px(1.5f), 0, t);
            dl->AddRect(ImVec2(c.x + g, c.y + g), ImVec2(c.x + s, c.y + s), col, px(1.5f), 0, t);
            break;
        }
        case VectorIcon::Outline: {
            for (int i = -1; i <= 1; ++i) {
                float y = c.y + i * r * 0.56f;
                float x0 = (i == 0) ? c.x - r * 0.50f : c.x - r * 0.80f;
                dl->AddLine(ImVec2(x0, y), ImVec2(c.x + r * 0.82f, y), col, t);
            }
            break;
        }
        case VectorIcon::Info: {
            dl->AddCircle(c, r * 0.86f, col, 20, t);
            dl->AddCircleFilled(ImVec2(c.x, c.y - r * 0.34f), px(1.2f), col, 10);
            dl->AddLine(ImVec2(c.x, c.y - r * 0.04f), ImVec2(c.x, c.y + r * 0.44f), col, t);
            break;
        }
        case VectorIcon::FitWidth: {
            dl->AddRect(ImVec2(c.x - r * 0.78f, c.y - r * 0.65f), ImVec2(c.x + r * 0.78f, c.y + r * 0.65f), col, px(2.0f), 0, t);
            dl->AddLine(ImVec2(c.x - r * 0.42f, c.y), ImVec2(c.x + r * 0.42f, c.y), col, t);
            dl->AddLine(ImVec2(c.x - r * 0.42f, c.y), ImVec2(c.x - r * 0.22f, c.y - r * 0.20f), col, t);
            dl->AddLine(ImVec2(c.x - r * 0.42f, c.y), ImVec2(c.x - r * 0.22f, c.y + r * 0.20f), col, t);
            dl->AddLine(ImVec2(c.x + r * 0.42f, c.y), ImVec2(c.x + r * 0.22f, c.y - r * 0.20f), col, t);
            dl->AddLine(ImVec2(c.x + r * 0.42f, c.y), ImVec2(c.x + r * 0.22f, c.y + r * 0.20f), col, t);
            break;
        }
        case VectorIcon::Plus: {
            dl->AddLine(ImVec2(c.x - r * 0.58f, c.y), ImVec2(c.x + r * 0.58f, c.y), col, t * 1.15f);
            dl->AddLine(ImVec2(c.x, c.y - r * 0.58f), ImVec2(c.x, c.y + r * 0.58f), col, t * 1.15f);
            break;
        }
        case VectorIcon::Minus: {
            dl->AddLine(ImVec2(c.x - r * 0.58f, c.y), ImVec2(c.x + r * 0.58f, c.y), col, t * 1.15f);
            break;
        }
        case VectorIcon::ChevronLeft: {
            ImVec2 pts[3] = {
                { c.x + r * 0.28f, c.y - r * 0.55f },
                { c.x - r * 0.30f, c.y },
                { c.x + r * 0.28f, c.y + r * 0.55f }
            };
            dl->AddPolyline(pts, 3, col, 0, t);
            break;
        }
        case VectorIcon::ChevronRight: {
            ImVec2 pts[3] = {
                { c.x - r * 0.28f, c.y - r * 0.55f },
                { c.x + r * 0.30f, c.y },
                { c.x - r * 0.28f, c.y + r * 0.55f }
            };
            dl->AddPolyline(pts, 3, col, 0, t);
            break;
        }
        case VectorIcon::Close: {
            dl->AddLine(ImVec2(c.x - r * 0.48f, c.y - r * 0.48f), ImVec2(c.x + r * 0.48f, c.y + r * 0.48f), col, t);
            dl->AddLine(ImVec2(c.x + r * 0.48f, c.y - r * 0.48f), ImVec2(c.x - r * 0.48f, c.y + r * 0.48f), col, t);
            break;
        }
        case VectorIcon::Check: {
            ImVec2 pts[3] = {
                { c.x - r * 0.55f, c.y + r * 0.05f },
                { c.x - r * 0.14f, c.y + r * 0.46f },
                { c.x + r * 0.58f, c.y - r * 0.40f }
            };
            dl->AddPolyline(pts, 3, col, 0, t * 1.25f);
            break;
        }
    }
}

bool ReaderUI::icon_button(const char* id, VectorIcon icon, float size, bool active, const char* tooltip,
                           ImVec4 bg_override, ImVec4 hover_override, ImVec4 icon_color_override, float rounding) {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImVec2 pos = ImGui::GetCursorScreenPos();
    bool clicked = ImGui::InvisibleButton(id, ImVec2(size, size));
    bool hovered = ImGui::IsItemHovered();
    if (hovered) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);

    ImDrawList* dl = ImGui::GetWindowDrawList();
    ImVec2 b(pos.x + size, pos.y + size);

    bool has_bg_override = bg_override.w > 0.01f;
    if (has_bg_override) {
        ImVec4 fill = hovered && hover_override.w > 0.01f ? hover_override : bg_override;
        dl->AddRectFilled(pos, b, ImGui::ColorConvertFloat4ToU32(fill), px(rounding));
    } else if (active) {
        dl->AddRectFilled(pos, b, ImGui::ColorConvertFloat4ToU32(p.surface_active), px(rounding));
    } else if (hovered) {
        dl->AddRectFilled(pos, b, ImGui::ColorConvertFloat4ToU32(p.surface_hover), px(rounding));
    }

    ImVec4 icon_col = (icon_color_override.w > 0.01f)
        ? icon_color_override
        : (active ? p.accent : (hovered ? p.text_primary : p.text_muted));
    draw_vector_icon(dl, icon, ImVec2(pos.x + size * 0.5f, pos.y + size * 0.5f), size * 0.25f,
                     ImGui::ColorConvertFloat4ToU32(icon_col));

    if (hovered && tooltip && tooltip[0] != '\0') {
        ImGui::SetTooltip("%s", tooltip);
    }
    return clicked;
}

void ReaderUI::render_frame() {
    ImGuiIO& io = ImGui::GetIO();

    // Keyboard shortcuts
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_O)) open_file_dialog();
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_F) && engine_.is_open()) show_find_bar_ = true;
    if (io.KeyCtrl && io.KeyShift && ImGui::IsKeyPressed(ImGuiKey_C) && engine_.is_open()) open_copy_text_modal();
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_B)) show_filter_popover_ = !show_filter_popover_;
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_Comma)) show_settings_modal_ = true;
    if (io.KeyCtrl && (ImGui::IsKeyPressed(ImGuiKey_Equal) || ImGui::IsKeyPressed(ImGuiKey_KeypadAdd))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() * 1.15f);
    }
    if (io.KeyCtrl && (ImGui::IsKeyPressed(ImGuiKey_Minus) || ImGui::IsKeyPressed(ImGuiKey_KeypadSubtract))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() / 1.15f);
    }

    const float header_h = px(54.0f);
    const float accent_h = get_theme_palette(theme_, dark_mode_).has_accent_line ? px(2.0f) : 0.0f;
    const float top_total_h = header_h + accent_h;
    const float sidebar_w = px(244.0f);

    ImGui::SetNextWindowPos(ImVec2(0, 0));
    ImGui::SetNextWindowSize(io.DisplaySize);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(0, 0));
    ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, ImVec2(0, 0));
    ImGui::Begin("PDFViewerMain", nullptr,
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoBringToFrontOnFocus | ImGuiWindowFlags_NoScrollbar |
        ImGuiWindowFlags_NoScrollWithMouse);

    draw_top_toolbar(io.DisplaySize.x);

    float content_h = std::max(1.0f, io.DisplaySize.y - top_total_h);
    bool show_sidebar = sidebar_open_;
    float vp_w = show_sidebar ? std::max(1.0f, io.DisplaySize.x - sidebar_w) : io.DisplaySize.x;

    ImGui::SetCursorPos(ImVec2(0, top_total_h));
    if (show_sidebar) {
        draw_sidebar(content_h);
        ImGui::SameLine(0, 0);
    }

    draw_viewport(vp_w, content_h);

    if (show_find_bar_ && engine_.is_open()) {
        draw_find_bar();
    }
    if (show_copy_modal_ && engine_.is_open()) {
        draw_copy_text_modal();
    }
    if (show_filter_popover_) {
        draw_blue_light_popover();
    }
    if (show_settings_modal_) {
        draw_settings_modal();
    }
    if (filter_.tint_entire_window) {
        filter_.draw_overlay(ImVec2(0, 0), io.DisplaySize);
    }

    ImGui::End();
    ImGui::PopStyleVar(2);
}

void ReaderUI::draw_top_toolbar(float width) {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    const float header_h = px(54.0f);
    const float accent_h = p.has_accent_line ? px(2.0f) : 0.0f;
    const float btn_sz = px(34.0f);
    const float gap = px(6.0f);
    const float btn_y = (header_h - btn_sz) * 0.5f;

    ImDrawList* dl = ImGui::GetWindowDrawList();
    ImVec2 pos = ImGui::GetCursorScreenPos();

    dl->AddRectFilled(pos, ImVec2(pos.x + width, pos.y + header_h),
                      ImGui::ColorConvertFloat4ToU32(p.header_bg));
    if (p.has_accent_line) {
        draw_accent_gradient_strip(dl,
            ImVec2(pos.x, pos.y + header_h),
            ImVec2(pos.x + width, pos.y + header_h + accent_h), p);
    } else {
        dl->AddLine(ImVec2(pos.x, pos.y + header_h - 1.0f),
                    ImVec2(pos.x + width, pos.y + header_h - 1.0f),
                    ImGui::ColorConvertFloat4ToU32(p.border), 1.0f);
    }

    // Left controls cluster
    float lx = px(14.0f);
    ImGui::SetCursorPos(ImVec2(lx, btn_y));
    if (icon_button("##tb_sidebar", VectorIcon::Sidebar, btn_sz, sidebar_open_, "Toggle sidebar")) {
        sidebar_open_ = !sidebar_open_;
    }
    lx += btn_sz + gap;

    ImGui::SetCursorPos(ImVec2(lx, btn_y));
    if (icon_button("##tb_open", VectorIcon::OpenFile, btn_sz, false, "Open PDF (Ctrl+O)")) {
        open_file_dialog();
    }
    lx += btn_sz + gap;

    if (engine_.is_open()) {
        ImGui::SetCursorPos(ImVec2(lx, btn_y));
        if (icon_button("##tb_find", VectorIcon::Search, btn_sz, show_find_bar_, "Find words (Ctrl+F)")) {
            show_find_bar_ = !show_find_bar_;
        }
        lx += btn_sz + gap;

        ImGui::SetCursorPos(ImVec2(lx, btn_y));
        if (icon_button("##tb_copy", VectorIcon::Copy, btn_sz, show_copy_modal_, "Select & copy page text (Ctrl+Shift+C)")) {
            open_copy_text_modal();
        }
    }

    // Center title (logo + PDF VIEWER when empty, document filename when open)
    if (!engine_.is_open()) {
        const char* brand = "PDF VIEWER";
        if (font_bold_) ImGui::PushFont(font_bold_);
        ImVec2 tsz = ImGui::CalcTextSize(brand);
        float logo_sz = logo_srv_ ? px(22.0f) : 0.0f;
        float logo_gap = logo_srv_ ? px(8.0f) : 0.0f;
        float total_w = logo_sz + logo_gap + tsz.x;
        float cx = (width - total_w) * 0.5f;
        float cy = (header_h - tsz.y) * 0.5f;

        if (logo_srv_) {
            float ly = (header_h - logo_sz) * 0.5f;
            dl->AddImage((ImTextureID)(intptr_t)logo_srv_,
                         ImVec2(pos.x + cx, pos.y + ly),
                         ImVec2(pos.x + cx + logo_sz, pos.y + ly + logo_sz));
        }
        dl->AddText(ImVec2(pos.x + cx + logo_sz + logo_gap, pos.y + cy),
                    ImGui::ColorConvertFloat4ToU32(p.text_primary), brand);
        if (font_bold_) ImGui::PopFont();
    } else {
        const std::string& name = engine_.display_name();
        if (font_bold_) ImGui::PushFont(font_bold_);
        ImVec2 tsz = ImGui::CalcTextSize(name.c_str());
        float max_w = std::max(px(120.0f), width - px(520.0f));
        float draw_x = (width - std::min(tsz.x, max_w)) * 0.5f;
        ImGui::SetCursorPos(ImVec2(draw_x, (header_h - tsz.y) * 0.5f));
        ImGui::TextColored(p.text_primary, "%s", name.c_str());
        if (font_bold_) ImGui::PopFont();
    }

    // Right controls cluster
    float rx = width - px(14.0f);

    rx -= btn_sz;
    ImGui::SetCursorPos(ImVec2(rx, btn_y));
    if (icon_button("##tb_settings", VectorIcon::Settings, btn_sz, show_settings_modal_, "Settings & Themes (Ctrl+,)")) {
        show_settings_modal_ = !show_settings_modal_;
        if (show_settings_modal_) show_filter_popover_ = false;
    }

    rx -= (btn_sz + gap);
    ImGui::SetCursorPos(ImVec2(rx, btn_y));
    if (icon_button("##tb_eye", VectorIcon::Eye, btn_sz, filter_.enabled || show_filter_popover_, "Blue Light Filter (Ctrl+B)")) {
        show_filter_popover_ = !show_filter_popover_;
        if (show_filter_popover_) show_settings_modal_ = false;
    }

    rx -= (btn_sz + gap);
    ImGui::SetCursorPos(ImVec2(rx, btn_y));
    if (icon_button("##tb_dark", dark_mode_ ? VectorIcon::Sun : VectorIcon::Moon, btn_sz, false,
                    dark_mode_ ? "Switch to Light Mode" : "Switch to Dark Mode")) {
        dark_mode_ = !dark_mode_;
        apply_theme();
        save_state();
    }

    // Page counter: "1  of —" when empty, "1  of N" when open
    char total_lbl[32];
    if (engine_.is_open()) std::snprintf(total_lbl, sizeof(total_lbl), "of %d", engine_.page_count());
    else std::snprintf(total_lbl, sizeof(total_lbl), "of —");

    ImVec2 total_sz = ImGui::CalcTextSize(total_lbl);
    rx -= (total_sz.x + px(14.0f));
    ImGui::SetCursorPos(ImVec2(rx, (header_h - total_sz.y) * 0.5f));
    ImGui::TextColored(p.text_muted, "%s", total_lbl);

    float input_w = px(48.0f);
    rx -= (input_w + px(8.0f));
    float input_h = ImGui::GetFrameHeight();
    ImGui::SetCursorPos(ImVec2(rx, (header_h - input_h) * 0.5f));
    ImGui::SetNextItemWidth(input_w);
    ImGui::PushStyleColor(ImGuiCol_FrameBg, p.surface_muted);
    ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, px(7.0f));
    if (!engine_.is_open()) ImGui::BeginDisabled();
    if (ImGui::InputText("##pagejump", page_input_buf_, sizeof(page_input_buf_),
        ImGuiInputTextFlags_EnterReturnsTrue | ImGuiInputTextFlags_CharsDecimal)) {
        jump_to_page(std::atoi(page_input_buf_));
    }
    if (!engine_.is_open()) ImGui::EndDisabled();
    ImGui::PopStyleVar();
    ImGui::PopStyleColor();
}

void ReaderUI::draw_sidebar(float height) {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    const float sidebar_w = px(244.0f);
    const float tab_bar_h = px(48.0f);

    ImGui::PushStyleColor(ImGuiCol_ChildBg, p.sidebar_bg);
    ImGui::BeginChild("Sidebar", ImVec2(sidebar_w, height), false, ImGuiWindowFlags_NoScrollbar);

    ImVec2 sb_pos = ImGui::GetWindowPos();
    ImDrawList* outer_dl = ImGui::GetWindowDrawList();

    // Main sidebar body
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(px(12.0f), px(12.0f)));
    ImGui::BeginChild("SidebarContent", ImVec2(sidebar_w - px(1.0f), height - tab_bar_h), false);

    if (sidebar_tab_ == SidebarTab::Thumbnails) {
        if (!engine_.is_open()) {
            ImGui::Spacing();
            ImGui::Spacing();
            ImGui::TextColored(p.text_muted, "Open a PDF to browse");
            ImGui::TextColored(p.text_muted, "page thumbnails.");
        } else {
            int count = engine_.page_count();
            float card_w = sidebar_w - px(26.0f);
            float card_h = px(206.0f);
            ImGuiListClipper clipper;
            clipper.Begin(count, card_h + px(8.0f));
            int first_t = 0, last_t = 0;

            while (clipper.Step()) {
                first_t = clipper.DisplayStart;
                last_t = clipper.DisplayEnd;
                for (int i = clipper.DisplayStart; i < clipper.DisplayEnd; ++i) {
                    const PageEntry* thumb = engine_.get_or_render_thumbnail(i, 136);
                    bool active = (i + 1 == current_page_);

                    ImGui::PushStyleColor(ImGuiCol_ChildBg, active ? p.surface_active : ImVec4(0, 0, 0, 0));
                    ImGui::PushStyleVar(ImGuiStyleVar_ChildRounding, px(10.0f));
                    ImGui::SetCursorPosX(px(12.0f));
                    ImGui::BeginChild(static_cast<ImGuiID>(1000 + i), ImVec2(card_w, card_h), false, ImGuiWindowFlags_NoScrollbar);

                    if (thumb && thumb->srv) {
                        float draw_w = px(136.0f);
                        float draw_h = std::min(card_h - px(38.0f),
                            draw_w * (static_cast<float>(thumb->height) / std::max(1, thumb->width)));
                        float tx = (card_w - draw_w) * 0.5f;
                        float ty = px(10.0f);
                        ImVec2 tpos = ImGui::GetCursorScreenPos();
                        tpos.x += tx;
                        tpos.y += ty;
                        ImGui::GetWindowDrawList()->AddRectFilled(
                            ImVec2(tpos.x + px(1.0f), tpos.y + px(2.0f)),
                            ImVec2(tpos.x + draw_w + px(1.0f), tpos.y + draw_h + px(2.0f)),
                            IM_COL32(0, 0, 0, dark_mode_ ? 80 : 28), px(3.0f));

                        ImGui::SetCursorPos(ImVec2(tx, ty));
                        ImGui::PushStyleVar(ImGuiStyleVar_FramePadding, ImVec2(0, 0));
                        if (ImGui::ImageButton("##thumb", (ImTextureID)(intptr_t)thumb->srv, ImVec2(draw_w, draw_h))) {
                            jump_to_page(i + 1);
                        }
                        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
                        ImGui::PopStyleVar();
                    }

                    char num_buf[16];
                    std::snprintf(num_buf, sizeof(num_buf), "%d", i + 1);
                    if (active && font_bold_) ImGui::PushFont(font_bold_);
                    ImVec2 nsz = ImGui::CalcTextSize(num_buf);
                    ImGui::SetCursorPos(ImVec2((card_w - nsz.x) * 0.5f, card_h - nsz.y - px(8.0f)));
                    ImGui::TextColored(active ? p.accent : p.text_muted, "%s", num_buf);
                    if (active && font_bold_) ImGui::PopFont();

                    ImGui::EndChild();
                    ImGui::PopStyleVar();
                    ImGui::PopStyleColor();
                    ImGui::Dummy(ImVec2(0, px(6.0f)));
                }
            }
            engine_.prune_thumbnails(first_t, last_t);
        }
    } else if (sidebar_tab_ == SidebarTab::Outline) {
        ImGui::SetCursorPosX(px(12.0f));
        ImGui::SetCursorPosY(px(12.0f));
        if (!engine_.is_open() || engine_.outline().empty()) {
            ImGui::TextColored(p.text_muted, engine_.is_open() ? "No outline in this PDF." : "Open a PDF to view outline.");
        } else {
            for (const auto& item : engine_.outline()) {
                ImGui::Indent(px(12.0f + static_cast<float>(item.depth * 12)));
                if (ImGui::Selectable(item.title.c_str(), item.page + 1 == current_page_)) {
                    jump_to_page(item.page + 1);
                }
                if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
                ImGui::Unindent(px(12.0f + static_cast<float>(item.depth * 12)));
            }
        }
    } else {
        // Document Info tab (clean user-facing details, no raw telemetry)
        ImGui::SetCursorPos(ImVec2(px(14.0f), px(14.0f)));
        ImGui::BeginGroup();
        if (font_bold_) ImGui::PushFont(font_bold_);
        ImGui::TextColored(p.text_primary, "Document Info");
        if (font_bold_) ImGui::PopFont();
        ImGui::Dummy(ImVec2(0, px(6.0f)));

        if (engine_.is_open()) {
            ImGui::TextColored(p.text_muted, "File");
            ImGui::PushTextWrapPos(sidebar_w - px(24.0f));
            ImGui::TextColored(p.text_primary, "%s", engine_.display_name().c_str());
            ImGui::PopTextWrapPos();
            ImGui::Dummy(ImVec2(0, px(4.0f)));
            ImGui::TextColored(p.text_muted, "Pages: %d", engine_.page_count());
            if (engine_.page_count() > 0) {
                const PageMetrics& m = engine_.metrics(0);
                ImGui::TextColored(p.text_muted, "Size: %.0f x %.0f pt", m.width_pt, m.height_pt);
            }
        } else {
            ImGui::TextColored(p.text_muted, "No document opened yet.");
        }

        ImGui::Dummy(ImVec2(0, px(14.0f)));
        ImGui::PushStyleColor(ImGuiCol_Button, p.surface);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.surface_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, p.text_primary);
        ImGui::PushStyleVar(ImGuiStyleVar_FrameBorderSize, 1.0f);
        ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, px(8.0f));
        if (ImGui::Button("Set as Default PDF App", ImVec2(sidebar_w - px(28.0f), px(34.0f)))) {
            ShellExecuteW(hwnd_, L"open", L"ms-settings:defaultapps", nullptr, nullptr, SW_SHOWNORMAL);
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleVar(2);
        ImGui::PopStyleColor(3);
        ImGui::EndGroup();
    }

    ImGui::EndChild();
    ImGui::PopStyleVar();

    // Bottom divider + clean vector tab switcher bar
    float bar_y = height - tab_bar_h;
    outer_dl->AddLine(ImVec2(sb_pos.x, sb_pos.y + bar_y),
                      ImVec2(sb_pos.x + sidebar_w - px(1.0f), sb_pos.y + bar_y),
                      ImGui::ColorConvertFloat4ToU32(p.border), 1.0f);

    float icon_sz = px(34.0f);
    float slot_w = sidebar_w / 3.0f;
    float iy = bar_y + (tab_bar_h - icon_sz) * 0.5f;

    ImGui::SetCursorPos(ImVec2((slot_w - icon_sz) * 0.5f, iy));
    if (icon_button("##tab_grid", VectorIcon::Grid, icon_sz, sidebar_tab_ == SidebarTab::Thumbnails, "Pages")) {
        sidebar_tab_ = SidebarTab::Thumbnails;
    }
    ImGui::SetCursorPos(ImVec2(slot_w + (slot_w - icon_sz) * 0.5f, iy));
    if (icon_button("##tab_toc", VectorIcon::Outline, icon_sz, sidebar_tab_ == SidebarTab::Outline, "Outline")) {
        sidebar_tab_ = SidebarTab::Outline;
    }
    ImGui::SetCursorPos(ImVec2(slot_w * 2.0f + (slot_w - icon_sz) * 0.5f, iy));
    if (icon_button("##tab_info", VectorIcon::Info, icon_sz, sidebar_tab_ == SidebarTab::Info, "Document Info")) {
        sidebar_tab_ = SidebarTab::Info;
    }

    // Crisp 1px right border separating sidebar from reading canvas
    outer_dl->AddLine(ImVec2(sb_pos.x + sidebar_w - 0.5f, sb_pos.y),
                      ImVec2(sb_pos.x + sidebar_w - 0.5f, sb_pos.y + height),
                      ImGui::ColorConvertFloat4ToU32(p.border), 1.0f);

    ImGui::EndChild();
    ImGui::PopStyleColor();
}

void ReaderUI::draw_empty_state(ImVec2 vp_pos, float width, float height) {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImDrawList* dl = ImGui::GetWindowDrawList();

    float logo_sz = logo_srv_ ? px(156.0f) : 0.0f;
    float btn_w = px(176.0f);
    float btn_h = px(44.0f);
    float drop_w = px(280.0f);
    float drop_h = px(78.0f);
    float gap_1 = logo_srv_ ? px(26.0f) : 0.0f;
    float gap_2 = px(18.0f);
    float total_h = logo_sz + gap_1 + btn_h + gap_2 + drop_h;

    float start_y = std::max(px(28.0f), (height - total_h) * 0.48f);

    // 1. Crisp hero PDF logo directly from embedded app.ico
    if (logo_srv_) {
        float lx = vp_pos.x + (width - logo_sz) * 0.5f;
        float ly = vp_pos.y + start_y;
        dl->AddImage((ImTextureID)(intptr_t)logo_srv_,
                     ImVec2(lx, ly), ImVec2(lx + logo_sz, ly + logo_sz));
    }

    // 2. Primary accent "Open a PDF" button
    float by = start_y + logo_sz + gap_1;
    ImGui::SetCursorPos(ImVec2((width - btn_w) * 0.5f, by));
    if (font_bold_) ImGui::PushFont(font_bold_);
    ImGui::PushStyleColor(ImGuiCol_Button, p.accent);
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.accent_hover);
    ImGui::PushStyleColor(ImGuiCol_ButtonActive, p.accent_hover);
    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 1, 1, 1));
    ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, px(10.0f));
    if (ImGui::Button("Open a PDF", ImVec2(btn_w, btn_h))) {
        open_file_dialog();
    }
    if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
    ImGui::PopStyleVar();
    ImGui::PopStyleColor(4);
    if (font_bold_) ImGui::PopFont();

    // 3. Clean dashed drop zone card with ONLY "Drag PDF here" text (no extra icon)
    float dy = by + btn_h + gap_2;
    ImVec2 da(vp_pos.x + (width - drop_w) * 0.5f, vp_pos.y + dy);
    ImVec2 db(da.x + drop_w, da.y + drop_h);
    dl->AddRectFilled(da, db, ImGui::ColorConvertFloat4ToU32(p.surface), px(14.0f));
    draw_dashed_rounded_rect(dl, da, db, px(14.0f), ImGui::ColorConvertFloat4ToU32(p.border),
                             std::max(1.2f, px(1.5f)), px(7.0f), px(5.0f));

    const char* drop_text = "Drag PDF here";
    ImVec2 tsz = ImGui::CalcTextSize(drop_text);
    dl->AddText(ImVec2(da.x + (drop_w - tsz.x) * 0.5f, da.y + (drop_h - tsz.y) * 0.5f),
                ImGui::ColorConvertFloat4ToU32(p.text_muted), drop_text);
}

void ReaderUI::draw_viewport(float width, float height) {
    last_viewport_width_ = width;
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImVec2 vp_pos = ImGui::GetCursorScreenPos();

    ImGui::PushStyleColor(ImGuiCol_ChildBg, p.app_bg);
    ImGui::BeginChild("ReaderViewport", ImVec2(width, height), false);

    if (!engine_.is_open()) {
        draw_empty_state(vp_pos, width, height);
        if (!filter_.tint_entire_window) {
            filter_.draw_overlay(vp_pos, ImVec2(vp_pos.x + width, vp_pos.y + height));
        }
        ImGui::EndChild();
        ImGui::PopStyleColor();
        return;
    }

    // Handle Ctrl + Mouse Wheel zoom (debounced rasterization in PdfEngine)
    ImGuiIO& io = ImGui::GetIO();
    if (ImGui::IsWindowHovered() && io.KeyCtrl && io.MouseWheel != 0.0f) {
        fit_to_width_ = false;
        float next = engine_.target_zoom() * (io.MouseWheel > 0 ? 1.12f : 1.0f / 1.12f);
        engine_.request_zoom(next);
    }

    if (fit_to_width_ && engine_.page_count() > 0) {
        float natural_w = engine_.metrics(0).width_pt;
        engine_.request_zoom(std::max(0.5f, (width - px(64.0f)) / natural_w));
    }

    const float page_gap = px(20.0f);
    float scroll_y = ImGui::GetScrollY();
    float zoom = engine_.target_zoom();
    int first_visible = -1, last_visible = -1;
    float y_cursor = page_gap;

    for (int i = 0; i < engine_.page_count(); ++i) {
        const PageMetrics& m = engine_.metrics(i);
        float pw = m.width_pt * zoom;
        float ph = m.height_pt * zoom;

        if (pending_scroll_page_ == i + 1) {
            ImGui::SetScrollY(std::max(0.0f, y_cursor - page_gap));
            pending_scroll_page_ = -1;
        }

        if (y_cursor + ph >= scroll_y && y_cursor <= scroll_y + height) {
            if (first_visible == -1) first_visible = i;
            last_visible = i;
        }

        float x = std::max(px(20.0f), (width - pw) * 0.5f);
        ImGui::SetCursorPos(ImVec2(x, y_cursor));

        ImVec2 page_screen_min = ImGui::GetCursorScreenPos();
        ImDrawList* dl = ImGui::GetWindowDrawList();

        // Subtle card elevation shadow + hairline border
        dl->AddRectFilled(
            ImVec2(page_screen_min.x + px(2.0f), page_screen_min.y + px(3.0f)),
            ImVec2(page_screen_min.x + pw + px(2.0f), page_screen_min.y + ph + px(4.0f)),
            IM_COL32(0, 0, 0, dark_mode_ ? 105 : 26), px(2.0f));

        const PageEntry* entry = engine_.get_page_texture(i);
        if (entry && entry->srv) {
            ImGui::Image((ImTextureID)(intptr_t)entry->srv, ImVec2(pw, ph));
        } else {
            dl->AddRectFilled(
                page_screen_min, ImVec2(page_screen_min.x + pw, page_screen_min.y + ph),
                dark_mode_ ? IM_COL32(28, 32, 42, 255) : IM_COL32(255, 255, 255, 255));
            ImGui::Dummy(ImVec2(pw, ph));
        }

        // Live search match highlight rectangles
        if (show_find_bar_ && !search_matches_.empty()) {
            for (size_t mi = 0; mi < search_matches_.size(); ++mi) {
                const SearchMatch& hit = search_matches_[mi];
                if (hit.page != i) continue;
                bool active = (static_cast<int>(mi) == active_match_idx_);
                ImVec2 rmin(page_screen_min.x + hit.x0 * zoom, page_screen_min.y + hit.y0 * zoom);
                ImVec2 rmax(page_screen_min.x + hit.x1 * zoom, page_screen_min.y + hit.y1 * zoom);
                dl->AddRectFilled(rmin, rmax,
                    active ? IM_COL32(249, 115, 22, 130) : IM_COL32(250, 204, 21, 115), px(2.0f));
                if (active) {
                    dl->AddRect(rmin, rmax, IM_COL32(224, 36, 1, 220), px(2.0f), 0, 1.5f);
                }
            }
        }

        y_cursor += ph + page_gap;
    }

    if (first_visible >= 0) {
        engine_.update_visible_window(first_visible, last_visible);
        if (current_page_ != first_visible + 1) {
            current_page_ = first_visible + 1;
            last_file_page_ = current_page_;
            std::snprintf(page_input_buf_, sizeof(page_input_buf_), "%d", current_page_);
        }
    }

    if (!filter_.tint_entire_window) {
        filter_.draw_overlay(vp_pos, ImVec2(vp_pos.x + width, vp_pos.y + height));
    }

    draw_floating_zoom_controls(vp_pos, ImVec2(width, height));

    ImGui::EndChild();
    ImGui::PopStyleColor();
}

void ReaderUI::draw_floating_zoom_controls(ImVec2 vp_pos, ImVec2 vp_size) {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    const float fab_sz = px(42.0f);
    const float fab_gap = px(8.0f);
    const float total_h = fab_sz * 3.0f + fab_gap * 2.0f;

    ImGui::SetNextWindowPos(ImVec2(vp_pos.x + vp_size.x - fab_sz - px(24.0f),
                                   vp_pos.y + vp_size.y - total_h - px(24.0f)));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(0, 0));
    ImGui::PushStyleVar(ImGuiStyleVar_ItemSpacing, ImVec2(0, fab_gap));
    ImGui::Begin("ZoomFAB", nullptr,
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoBackground |
        ImGuiWindowFlags_AlwaysAutoResize | ImGuiWindowFlags_NoSavedSettings);

    ImVec4 white(1, 1, 1, 1);
    if (icon_button("##fab_fit", VectorIcon::FitWidth, fab_sz, fit_to_width_,
                    "Fit to width", fit_to_width_ ? p.accent : p.fab_bg, p.fab_hover, white, 21.0f)) {
        fit_to_width_ = !fit_to_width_;
    }
    if (icon_button("##fab_plus", VectorIcon::Plus, fab_sz, false,
                    "Zoom in (Ctrl++)", p.fab_bg, p.fab_hover, white, 21.0f)) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() * 1.15f);
    }
    if (icon_button("##fab_minus", VectorIcon::Minus, fab_sz, false,
                    "Zoom out (Ctrl+-)", p.fab_bg, p.fab_hover, white, 21.0f)) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() / 1.15f);
    }

    ImGui::End();
    ImGui::PopStyleVar(2);
}

void ReaderUI::draw_blue_light_popover() {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImGuiIO& io = ImGui::GetIO();
    const float header_h = px(54.0f) + (p.has_accent_line ? px(2.0f) : 0.0f);
    const float pop_w = px(304.0f);

    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x - pop_w - px(16.0f), header_h + px(10.0f)));
    ImGui::SetNextWindowSize(ImVec2(pop_w, 0.0f));

    ImGui::PushStyleColor(ImGuiCol_WindowBg, p.surface);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, px(14.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(px(16.0f), px(14.0f)));
    ImGui::Begin("BlueLightPopover", nullptr,
        ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoResize |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings);

    if (font_bold_) ImGui::PushFont(font_bold_);
    ImGui::TextColored(p.text_primary, "Blue Light Filter");
    if (font_bold_) ImGui::PopFont();
    ImGui::SameLine(pop_w - px(44.0f));
    if (icon_button("##blf_close", VectorIcon::Close, px(24.0f), false, "Close")) {
        show_filter_popover_ = false;
    }

    ImGui::Dummy(ImVec2(0, px(4.0f)));
    ImGui::Checkbox("Enable filter", &filter_.enabled);
    ImGui::Dummy(ImVec2(0, px(4.0f)));

    const char* names[] = { "Off", "Soft", "Reading", "Amber", "Night" };
    float chip_w = (pop_w - px(32.0f) - px(16.0f)) / 5.0f;
    for (int i = 0; i < 5; ++i) {
        if (i > 0) ImGui::SameLine(0, px(4.0f));
        bool active = (static_cast<int>(filter_.preset) == i);
        ImGui::PushStyleColor(ImGuiCol_Button, active ? p.accent : p.surface_muted);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, active ? p.accent_hover : p.surface_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, active ? ImVec4(1, 1, 1, 1) : p.text_primary);
        ImGui::PushStyleVar(ImGuiStyleVar_FramePadding, ImVec2(px(2.0f), px(6.0f)));
        if (font_small_) ImGui::PushFont(font_small_);
        if (ImGui::Button(names[i], ImVec2(chip_w, 0))) {
            filter_.apply_preset(static_cast<FilterPreset>(i));
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        if (font_small_) ImGui::PopFont();
        ImGui::PopStyleVar();
        ImGui::PopStyleColor(3);
    }

    ImGui::Dummy(ImVec2(0, px(8.0f)));
    ImGui::TextColored(p.text_muted, "Warmth");
    ImGui::SetNextItemWidth(-1.0f);
    if (ImGui::SliderFloat("##blf_warmth", &filter_.warmth, 0.0f, 100.0f, "%.0f%%")) {
        if (filter_.warmth > 0.5f) filter_.enabled = true;
    }

    ImGui::Dummy(ImVec2(0, px(4.0f)));
    ImGui::TextColored(p.text_muted, "Brightness");
    ImGui::SetNextItemWidth(-1.0f);
    if (ImGui::SliderFloat("##blf_bright", &filter_.brightness, 40.0f, 100.0f, "%.0f%%")) {
        if (filter_.brightness < 99.5f) filter_.enabled = true;
    }

    ImGui::Dummy(ImVec2(0, px(6.0f)));
    ImGui::Checkbox("Tint entire window", &filter_.tint_entire_window);
    ImGui::SameLine(pop_w - px(74.0f));
    if (ImGui::SmallButton("Reset")) {
        filter_.reset();
    }

    ImGui::End();
    ImGui::PopStyleVar(3);
    ImGui::PopStyleColor();
}

void ReaderUI::draw_settings_modal() {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImGuiIO& io = ImGui::GetIO();
    const float mw = std::min(px(470.0f), io.DisplaySize.x - px(40.0f));

    if (!ImGui::IsPopupOpen("PDFViewerSettingsModal")) {
        ImGui::OpenPopup("PDFViewerSettingsModal");
    }
    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x * 0.5f, io.DisplaySize.y * 0.5f),
                            ImGuiCond_Always, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(mw, 0.0f));

    ImGui::PushStyleColor(ImGuiCol_PopupBg, p.surface);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, px(16.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(px(22.0f), px(20.0f)));

    bool open = true;
    if (ImGui::BeginPopupModal("PDFViewerSettingsModal", &open,
            ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoMove)) {
        ImDrawList* dl = ImGui::GetWindowDrawList();

        // Modal header
        float logo_sz = logo_srv_ ? px(24.0f) : 0.0f;
        ImVec2 hpos = ImGui::GetCursorScreenPos();
        if (logo_srv_) {
            dl->AddImage((ImTextureID)(intptr_t)logo_srv_, hpos, ImVec2(hpos.x + logo_sz, hpos.y + logo_sz));
            ImGui::SetCursorPosX(ImGui::GetCursorPosX() + logo_sz + px(10.0f));
        }
        if (font_bold_) ImGui::PushFont(font_bold_);
        ImGui::TextColored(p.text_primary, "Settings");
        if (font_bold_) ImGui::PopFont();
        ImGui::SameLine(mw - px(50.0f));
        if (icon_button("##set_close", VectorIcon::Close, px(28.0f), false, "Close")) {
            show_settings_modal_ = false;
            ImGui::CloseCurrentPopup();
        }

        ImGui::Dummy(ImVec2(0, px(10.0f)));
        ImGui::Separator();
        ImGui::Dummy(ImVec2(0, px(10.0f)));

        // Appearance toggle
        ImGui::TextColored(p.text_muted, "Appearance");
        ImGui::Dummy(ImVec2(0, px(4.0f)));
        float inner_w = mw - px(44.0f);
        float half_w = (inner_w - px(8.0f)) * 0.5f;

        ImGui::PushStyleColor(ImGuiCol_Button, !dark_mode_ ? p.accent : p.surface_muted);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, !dark_mode_ ? p.accent_hover : p.surface_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, !dark_mode_ ? ImVec4(1, 1, 1, 1) : p.text_primary);
        if (ImGui::Button("Light Mode", ImVec2(half_w, px(36.0f)))) {
            dark_mode_ = false;
            apply_theme();
            save_state();
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleColor(3);

        ImGui::SameLine(0, px(8.0f));
        ImGui::PushStyleColor(ImGuiCol_Button, dark_mode_ ? p.accent : p.surface_muted);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, dark_mode_ ? p.accent_hover : p.surface_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, dark_mode_ ? ImVec4(1, 1, 1, 1) : p.text_primary);
        if (ImGui::Button("Dark Mode", ImVec2(half_w, px(36.0f)))) {
            dark_mode_ = true;
            apply_theme();
            save_state();
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleColor(3);

        ImGui::Dummy(ImVec2(0, px(14.0f)));

        // 4-Theme Color Grid (2x2)
        ImGui::TextColored(p.text_muted, "Color Theme");
        ImGui::Dummy(ImVec2(0, px(4.0f)));
        const AppTheme themes[4] = { AppTheme::Classic, AppTheme::Ember, AppTheme::Indigo, AppTheme::Emerald };
        const float card_h = px(60.0f);

        for (int i = 0; i < 4; ++i) {
            if (i % 2 == 1) ImGui::SameLine(0, px(8.0f));
            AppTheme t = themes[i];
            bool selected = (theme_ == t);
            const ReaderPalette tp = get_theme_palette(t, false);

            ImVec2 cpos = ImGui::GetCursorScreenPos();
            char cid[32];
            std::snprintf(cid, sizeof(cid), "##theme_card_%d", i);
            if (ImGui::InvisibleButton(cid, ImVec2(half_w, card_h))) {
                theme_ = t;
                apply_theme();
                save_state();
            }
            bool hov = ImGui::IsItemHovered();
            if (hov) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);

            ImVec4 card_bg = selected ? p.accent_soft : (hov ? p.surface_hover : p.app_bg);
            ImVec4 card_bd = selected ? p.accent : p.border;
            dl->AddRectFilled(cpos, ImVec2(cpos.x + half_w, cpos.y + card_h),
                              ImGui::ColorConvertFloat4ToU32(card_bg), px(10.0f));
            dl->AddRect(cpos, ImVec2(cpos.x + half_w, cpos.y + card_h),
                        ImGui::ColorConvertFloat4ToU32(card_bd), px(10.0f), 0, selected ? 1.8f : 1.0f);

            // Swatch square + dark center dot
            float sw = px(30.0f);
            ImVec2 sa(cpos.x + px(12.0f), cpos.y + (card_h - sw) * 0.5f);
            ImVec2 sb(sa.x + sw, sa.y + sw);
            dl->AddRectFilled(sa, sb, ImGui::ColorConvertFloat4ToU32(tp.accent), px(7.0f));
            dl->AddCircleFilled(ImVec2((sa.x + sb.x) * 0.5f, (sa.y + sb.y) * 0.5f), px(6.5f),
                                ImGui::ColorConvertFloat4ToU32(get_theme_palette(t, true).header_bg), 16);

            // Theme title & subtitle
            if (font_bold_) ImGui::PushFont(font_bold_);
            dl->AddText(ImVec2(sb.x + px(10.0f), cpos.y + px(12.0f)),
                        ImGui::ColorConvertFloat4ToU32(p.text_primary), get_theme_name(t));
            if (font_bold_) ImGui::PopFont();
            if (font_small_) ImGui::PushFont(font_small_);
            dl->AddText(ImVec2(sb.x + px(10.0f), cpos.y + px(33.0f)),
                        ImGui::ColorConvertFloat4ToU32(p.text_muted), get_theme_subtitle(t));
            if (font_small_) ImGui::PopFont();

            if (selected) {
                draw_vector_icon(dl, VectorIcon::Check,
                                 ImVec2(cpos.x + half_w - px(18.0f), cpos.y + card_h * 0.5f),
                                 px(7.0f), ImGui::ColorConvertFloat4ToU32(p.accent));
            }
            if (i == 1) ImGui::Dummy(ImVec2(0, px(6.0f)));
        }

        ImGui::Dummy(ImVec2(0, px(14.0f)));
        ImGui::TextColored(p.text_muted, "Windows Default App");
        ImGui::Dummy(ImVec2(0, px(4.0f)));
        ImGui::PushStyleColor(ImGuiCol_Button, p.surface_muted);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.surface_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, p.text_primary);
        if (ImGui::Button("Set as Default PDF App", ImVec2(inner_w, px(36.0f)))) {
            ShellExecuteW(hwnd_, L"open", L"ms-settings:defaultapps", nullptr, nullptr, SW_SHOWNORMAL);
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleColor(3);

        ImGui::Dummy(ImVec2(0, px(10.0f)));
        ImGui::Checkbox("Fit pages to window width", &fit_to_width_);

        ImGui::Dummy(ImVec2(0, px(14.0f)));
        float done_w = px(92.0f);
        ImGui::SetCursorPosX(mw - px(22.0f) - done_w);
        if (font_bold_) ImGui::PushFont(font_bold_);
        ImGui::PushStyleColor(ImGuiCol_Button, p.accent);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.accent_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 1, 1, 1));
        if (ImGui::Button("Done", ImVec2(done_w, px(36.0f)))) {
            show_settings_modal_ = false;
            ImGui::CloseCurrentPopup();
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleColor(3);
        if (font_bold_) ImGui::PopFont();

        ImGui::EndPopup();
    }

    if (!open) show_settings_modal_ = false;
    ImGui::PopStyleVar(2);
    ImGui::PopStyleColor();
}

void ReaderUI::run_search() {
    search_matches_ = engine_.search_document(search_buf_, 500);
    if (!search_matches_.empty()) {
        active_match_idx_ = 0;
        jump_to_page(search_matches_[0].page + 1);
    } else {
        active_match_idx_ = -1;
    }
}

void ReaderUI::step_match(int delta) {
    if (search_matches_.empty()) return;
    int total = static_cast<int>(search_matches_.size());
    active_match_idx_ = (active_match_idx_ + delta + total) % total;
    jump_to_page(search_matches_[static_cast<size_t>(active_match_idx_)].page + 1);
}

void ReaderUI::open_copy_text_modal() {
    page_text_buf_ = engine_.extract_page_text(current_page_ - 1);
    show_copy_modal_ = true;
}

void ReaderUI::draw_find_bar() {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImGuiIO& io = ImGui::GetIO();
    const float header_h = px(54.0f) + (p.has_accent_line ? px(2.0f) : 0.0f);
    const float bar_w = px(386.0f);

    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x - bar_w - px(16.0f), header_h + px(10.0f)));
    ImGui::SetNextWindowSize(ImVec2(bar_w, 0.0f));

    ImGui::PushStyleColor(ImGuiCol_WindowBg, p.surface);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, px(12.0f));
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(px(12.0f), px(10.0f)));
    ImGui::Begin("FindWordsBar", nullptr,
        ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoResize |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings);

    ImGui::SetNextItemWidth(px(196.0f));
    bool submit = ImGui::InputTextWithHint("##findq", "Find words...", search_buf_, sizeof(search_buf_),
        ImGuiInputTextFlags_EnterReturnsTrue);
    if (submit) {
        if (io.KeyShift) step_match(-1);
        else if (!search_matches_.empty()) step_match(1);
        else run_search();
    }

    ImGui::SameLine(0, px(6.0f));
    ImGui::PushStyleColor(ImGuiCol_Button, p.accent);
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.accent_hover);
    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 1, 1, 1));
    if (ImGui::Button("Find", ImVec2(px(56.0f), 0))) run_search();
    ImGui::PopStyleColor(3);

    ImGui::SameLine(0, px(4.0f));
    if (icon_button("##find_prev", VectorIcon::ChevronLeft, px(28.0f), false, "Previous match")) step_match(-1);
    ImGui::SameLine(0, px(2.0f));
    if (icon_button("##find_next", VectorIcon::ChevronRight, px(28.0f), false, "Next match")) step_match(1);
    ImGui::SameLine(0, px(2.0f));
    if (icon_button("##find_close", VectorIcon::Close, px(28.0f), false, "Close")) show_find_bar_ = false;

    if (search_buf_[0] != '\0') {
        ImGui::Dummy(ImVec2(0, px(2.0f)));
        if (font_small_) ImGui::PushFont(font_small_);
        if (search_matches_.empty()) {
            ImGui::TextColored(p.text_muted, "No matches yet — press Enter or Find");
        } else {
            ImGui::TextColored(p.text_muted, "Match %d of %zu  ·  Page %d",
                active_match_idx_ + 1,
                search_matches_.size(),
                search_matches_[static_cast<size_t>(active_match_idx_)].page + 1);
        }
        if (font_small_) ImGui::PopFont();
    }

    ImGui::End();
    ImGui::PopStyleVar(3);
    ImGui::PopStyleColor();
}

void ReaderUI::draw_copy_text_modal() {
    const ReaderPalette p = get_theme_palette(theme_, dark_mode_);
    ImGuiIO& io = ImGui::GetIO();
    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x * 0.5f, io.DisplaySize.y * 0.5f),
                            ImGuiCond_Appearing, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(px(640.0f), px(450.0f)), ImGuiCond_Appearing);

    ImGui::PushStyleColor(ImGuiCol_WindowBg, p.surface);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowBorderSize, 1.0f);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowRounding, px(12.0f));

    if (ImGui::Begin("Select & Copy Page Text", &show_copy_modal_, ImGuiWindowFlags_NoCollapse)) {
        ImGui::PushStyleColor(ImGuiCol_Button, p.accent);
        ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.accent_hover);
        ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 1, 1, 1));
        if (ImGui::Button("Copy Entire Page")) {
            ImGui::SetClipboardText(page_text_buf_.c_str());
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);
        ImGui::PopStyleColor(3);

        ImGui::SameLine();
        if (ImGui::Button("Refresh")) {
            page_text_buf_ = engine_.extract_page_text(current_page_ - 1);
        }
        if (ImGui::IsItemHovered()) ImGui::SetMouseCursor(ImGuiMouseCursor_Hand);

        ImGui::SameLine();
        ImGui::TextColored(p.text_muted, "Page %d — drag to select, Ctrl+C to copy", current_page_);
        ImGui::Dummy(ImVec2(0, px(4.0f)));
        ImGui::Separator();
        ImGui::Dummy(ImVec2(0, px(4.0f)));

        ImGui::InputTextMultiline("##pagetext",
            page_text_buf_.empty() ? const_cast<char*>("") : page_text_buf_.data(),
            page_text_buf_.size() + 1,
            ImVec2(-1.0f, -1.0f),
            ImGuiInputTextFlags_ReadOnly);
    }
    ImGui::End();
    ImGui::PopStyleVar(2);
    ImGui::PopStyleColor();
}

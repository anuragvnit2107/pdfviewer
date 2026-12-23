#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif

#include "reader_ui.h"
#include "theme.h"

#include <windows.h>
#include <commdlg.h>
#include <shellapi.h>

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>

static constexpr float kHeaderHeight = 52.0f;
static constexpr float kSidebarWidth = 248.0f;
static constexpr float kPageGap = 20.0f;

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

ReaderUI::ReaderUI(PdfEngine& engine, HWND hwnd)
    : engine_(engine), hwnd_(hwnd) {
    load_state();
}

void ReaderUI::load_state() {
    std::ifstream in(get_state_file_path());
    if (!in) return;
    std::string key;
    int value = 1;
    while (in >> key >> value) {
        if (key == "dark_mode") dark_mode_ = (value != 0);
    }
    apply_evince_imgui_style(dark_mode_);
}

void ReaderUI::save_state() const {
    std::ofstream out(get_state_file_path());
    if (!out) return;
    out << "dark_mode " << (dark_mode_ ? 1 : 0) << "\n";
    if (engine_.is_open()) {
        out << "last_page " << current_page_ << "\n";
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
        current_page_ = 1;
        search_matches_.clear();
        active_match_idx_ = -1;
        page_text_buf_.clear();
        std::snprintf(page_input_buf_, sizeof(page_input_buf_), "%d", current_page_);
        pending_scroll_page_ = 1;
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
    std::snprintf(page_input_buf_, sizeof(page_input_buf_), "%d", current_page_);
    pending_scroll_page_ = current_page_;
}

void ReaderUI::render_frame() {
    ImGuiIO& io = ImGui::GetIO();

    // Keyboard shortcuts for PDF VIEWER.
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_O)) open_file_dialog();
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_F) && engine_.is_open()) show_find_bar_ = true;
    if (io.KeyCtrl && io.KeyShift && ImGui::IsKeyPressed(ImGuiKey_C) && engine_.is_open()) open_copy_text_modal();
    if (io.KeyCtrl && ImGui::IsKeyPressed(ImGuiKey_B)) show_filter_popover_ = !show_filter_popover_;
    if (io.KeyCtrl && (ImGui::IsKeyPressed(ImGuiKey_Equal) || ImGui::IsKeyPressed(ImGuiKey_KeypadAdd))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() * 1.15f);
    }
    if (io.KeyCtrl && (ImGui::IsKeyPressed(ImGuiKey_Minus) || ImGui::IsKeyPressed(ImGuiKey_KeypadSubtract))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() / 1.15f);
    }

    ImGui::SetNextWindowPos(ImVec2(0, 0));
    ImGui::SetNextWindowSize(io.DisplaySize);
    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(0, 0));
    ImGui::Begin("PDFViewerMain", nullptr,
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoMove |
        ImGuiWindowFlags_NoBringToFrontOnFocus | ImGuiWindowFlags_NoScrollbar);

    draw_top_toolbar(io.DisplaySize.x);

    float content_h = io.DisplaySize.y - kHeaderHeight;
    float vp_w = sidebar_open_ ? (io.DisplaySize.x - kSidebarWidth) : io.DisplaySize.x;

    if (sidebar_open_) {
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

    if (filter_.tint_entire_window) {
        filter_.draw_overlay(ImVec2(0, 0), io.DisplaySize);
    }

    ImGui::End();
    ImGui::PopStyleVar();
}

void ReaderUI::draw_top_toolbar(float width) {
    const ReaderPalette p = get_evince_palette(dark_mode_);
    ImDrawList* dl = ImGui::GetWindowDrawList();
    ImVec2 pos = ImGui::GetCursorScreenPos();

    dl->AddRectFilled(pos, ImVec2(pos.x + width, pos.y + kHeaderHeight),
        ImGui::ColorConvertFloat4ToU32(p.header_bg));
    // Crisp accent rule directly under the top bar.
    dl->AddLine(ImVec2(pos.x, pos.y + kHeaderHeight - 1),
        ImVec2(pos.x + width, pos.y + kHeaderHeight - 1),
        ImGui::ColorConvertFloat4ToU32(p.header_accent_line), 2.0f);

    ImGui::SetCursorPos(ImVec2(14, 10));
    ImGui::TextColored(p.accent, "PDF");
    ImGui::SameLine();
    ImGui::Text("VIEWER");

    ImGui::SameLine(sidebar_open_ ? kSidebarWidth + 14.0f : 126.0f);
    if (sidebar_open_) ImGui::PushStyleColor(ImGuiCol_Button, p.active_peach);
    if (ImGui::Button("Rail")) sidebar_open_ = !sidebar_open_;
    if (sidebar_open_) ImGui::PopStyleColor();

    ImGui::SameLine();
    if (ImGui::Button("Open")) open_file_dialog();

    if (engine_.is_open()) {
        ImGui::SameLine();
        if (ImGui::Button("Find")) show_find_bar_ = !show_find_bar_;
        ImGui::SameLine();
        if (ImGui::Button("Copy")) open_copy_text_modal();
    }

    // Centered filename label.
    const char* title = engine_.is_open() ? engine_.display_name().c_str() : "Drop a PDF file";
    float tw = ImGui::CalcTextSize(title).x;
    ImGui::SameLine((width - tw) * 0.5f);
    ImGui::Text("%s", title);

    // Right controls: page jump + dark mode + blue light filter.
    ImGui::SameLine(width - 290.0f);
    ImGui::SetNextItemWidth(48.0f);
    if (ImGui::InputText("##pagejump", page_input_buf_, sizeof(page_input_buf_),
        ImGuiInputTextFlags_EnterReturnsTrue | ImGuiInputTextFlags_CharsDecimal)) {
        jump_to_page(std::atoi(page_input_buf_));
    }
    ImGui::SameLine();
    ImGui::TextDisabled("of %d", engine_.page_count());

    ImGui::SameLine();
    if (ImGui::Button(dark_mode_ ? "Light" : "Dark")) {
        dark_mode_ = !dark_mode_;
        apply_evince_imgui_style(dark_mode_);
        save_state();
    }

    ImGui::SameLine();
    if (filter_.enabled || show_filter_popover_) {
        ImGui::PushStyleColor(ImGuiCol_Button, p.active_peach);
    }
    if (ImGui::Button("Eye")) {
        show_filter_popover_ = !show_filter_popover_;
    }
    if (filter_.enabled || show_filter_popover_) {
        ImGui::PopStyleColor();
    }

    ImGui::SetCursorPosY(kHeaderHeight);
}

void ReaderUI::draw_sidebar(float height) {
    const ReaderPalette p = get_evince_palette(dark_mode_);
    ImGui::PushStyleColor(ImGuiCol_ChildBg, p.sidebar_bg);
    ImGui::BeginChild("Sidebar", ImVec2(kSidebarWidth, height), false);

    float tab_bar_h = 46.0f;
    ImGui::BeginChild("SidebarContent", ImVec2(kSidebarWidth, height - tab_bar_h), false);

    if (sidebar_tab_ == SidebarTab::Thumbnails && engine_.is_open()) {
        int count = engine_.page_count();
        ImGuiListClipper clipper;
        clipper.Begin(count, 210.0f);
        int first_t = 0, last_t = 0;

        while (clipper.Step()) {
            first_t = clipper.DisplayStart;
            last_t = clipper.DisplayEnd;
            for (int i = clipper.DisplayStart; i < clipper.DisplayEnd; ++i) {
                const PageEntry* thumb = engine_.get_or_render_thumbnail(i, 136);
                bool active = (i + 1 == current_page_);
                if (active) ImGui::PushStyleColor(ImGuiCol_ChildBg, p.active_peach);
                ImGui::BeginChild(static_cast<ImGuiID>(i + 1), ImVec2(kSidebarWidth - 20.0f, 196.0f), false);
                if (thumb && thumb->srv) {
                    float draw_w = 136.0f;
                    float draw_h = draw_w * (static_cast<float>(thumb->height) / thumb->width);
                    ImGui::SetCursorPos(ImVec2((kSidebarWidth - 20.0f - draw_w) * 0.5f, 10.0f));
                    if (ImGui::ImageButton("##thumb", (ImTextureID)(intptr_t)thumb->srv, ImVec2(draw_w, draw_h))) {
                        jump_to_page(i + 1);
                    }
                }
                ImGui::SetCursorPosX((kSidebarWidth - 36.0f) * 0.5f);
                if (active) ImGui::TextColored(p.accent, "%d", i + 1);
                else ImGui::TextDisabled("%d", i + 1);
                ImGui::EndChild();
                if (active) ImGui::PopStyleColor();
            }
        }
        engine_.prune_thumbnails(first_t, last_t);
    } else if (sidebar_tab_ == SidebarTab::Outline) {
        for (const auto& item : engine_.outline()) {
            ImGui::Indent(static_cast<float>(item.depth * 12));
            if (ImGui::Selectable(item.title.c_str(), item.page + 1 == current_page_)) {
                jump_to_page(item.page + 1);
            }
            ImGui::Unindent(static_cast<float>(item.depth * 12));
        }
    } else {
        ImGui::Spacing();
        ImGui::TextDisabled("MuPDF cache: 32 MB max");
        ImGui::TextDisabled("Textures cached: %zu", engine_.cached_page_count());
        ImGui::TextDisabled("Est. VRAM: %.1f MB", engine_.estimated_vram_mb());
        ImGui::Spacing();
        ImGui::Separator();
        ImGui::Spacing();
        if (ImGui::Button("Set as Default PDF App")) {
            ShellExecuteW(hwnd_, L"open", L"ms-settings:defaultapps", nullptr, nullptr, SW_SHOWNORMAL);
        }
    }

    ImGui::EndChild();

    // Bottom icon bar switcher.
    if (ImGui::Button("Grid")) sidebar_tab_ = SidebarTab::Thumbnails;
    ImGui::SameLine();
    if (ImGui::Button("TOC")) sidebar_tab_ = SidebarTab::Outline;
    ImGui::SameLine();
    if (ImGui::Button("RAM")) sidebar_tab_ = SidebarTab::About;

    ImGui::EndChild();
    ImGui::PopStyleColor();
}

void ReaderUI::draw_viewport(float width, float height) {
    last_viewport_width_ = width;
    const ReaderPalette p = get_evince_palette(dark_mode_);
    ImVec2 vp_pos = ImGui::GetCursorScreenPos();

    ImGui::PushStyleColor(ImGuiCol_ChildBg, p.canvas_bg);
    ImGui::BeginChild("ReaderViewport", ImVec2(width, height), false);

    if (!engine_.is_open()) {
        ImGui::SetCursorPos(ImVec2(width * 0.5f - 130.0f, height * 0.45f));
        ImGui::TextDisabled("Drop a PDF here or click Open");
        ImGui::EndChild();
        ImGui::PopStyleColor();
        return;
    }

    // Handle Ctrl + Mouse Wheel zoom (debounced rasterization in PdfEngine).
    ImGuiIO& io = ImGui::GetIO();
    if (ImGui::IsWindowHovered() && io.KeyCtrl && io.MouseWheel != 0.0f) {
        fit_to_width_ = false;
        float next = engine_.target_zoom() * (io.MouseWheel > 0 ? 1.12f : 1.0f / 1.12f);
        engine_.request_zoom(next);
    }

    if (fit_to_width_ && engine_.page_count() > 0) {
        float natural_w = engine_.metrics(0).width_pt;
        engine_.request_zoom(std::max(0.5f, (width - 64.0f) / natural_w));
    }

    float scroll_y = ImGui::GetScrollY();
    float zoom = engine_.target_zoom();
    int first_visible = -1, last_visible = -1;
    float y_cursor = kPageGap;

    for (int i = 0; i < engine_.page_count(); ++i) {
        const PageMetrics& m = engine_.metrics(i);
        float pw = m.width_pt * zoom;
        float ph = m.height_pt * zoom;

        if (pending_scroll_page_ == i + 1) {
            ImGui::SetScrollY(std::max(0.0f, y_cursor - kPageGap));
            pending_scroll_page_ = -1;
        }

        if (y_cursor + ph >= scroll_y && y_cursor <= scroll_y + height) {
            if (first_visible == -1) first_visible = i;
            last_visible = i;
        }

        float x = std::max(16.0f, (width - pw) * 0.5f);
        ImGui::SetCursorPos(ImVec2(x, y_cursor));

        ImVec2 page_screen_min = ImGui::GetCursorScreenPos();
        const PageEntry* entry = engine_.get_page_texture(i);
        if (entry && entry->srv) {
            ImGui::Image((ImTextureID)(intptr_t)entry->srv, ImVec2(pw, ph));
        } else {
            // Lightweight placeholder box keeps scrollbar stable without holding VRAM.
            ImVec2 a = page_screen_min;
            ImGui::GetWindowDrawList()->AddRectFilled(
                a, ImVec2(a.x + pw, a.y + ph),
                dark_mode_ ? IM_COL32(28, 32, 40, 255) : IM_COL32(255, 255, 255, 255));
            ImGui::Dummy(ImVec2(pw, ph));
        }

        // Draw live search match highlight rectangles over rendered page.
        if (show_find_bar_ && !search_matches_.empty()) {
            ImDrawList* dl = ImGui::GetWindowDrawList();
            for (size_t mi = 0; mi < search_matches_.size(); ++mi) {
                const SearchMatch& hit = search_matches_[mi];
                if (hit.page != i) continue;
                bool active = (static_cast<int>(mi) == active_match_idx_);
                ImVec2 rmin(page_screen_min.x + hit.x0 * zoom, page_screen_min.y + hit.y0 * zoom);
                ImVec2 rmax(page_screen_min.x + hit.x1 * zoom, page_screen_min.y + hit.y1 * zoom);
                dl->AddRectFilled(rmin, rmax,
                    active ? IM_COL32(249, 115, 22, 130) : IM_COL32(250, 204, 21, 115), 2.0f);
                if (active) {
                    dl->AddRect(rmin, rmax, IM_COL32(224, 36, 1, 220), 2.0f, 0, 1.5f);
                }
            }
        }

        y_cursor += ph + kPageGap;
    }

    if (first_visible >= 0) {
        engine_.update_visible_window(first_visible, last_visible);
        if (current_page_ != first_visible + 1) {
            current_page_ = first_visible + 1;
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
    const ReaderPalette p = get_evince_palette(dark_mode_);
    ImGui::SetNextWindowPos(ImVec2(vp_pos.x + vp_size.x - 68.0f, vp_pos.y + vp_size.y - 168.0f));
    ImGui::Begin("ZoomFAB", nullptr,
        ImGuiWindowFlags_NoDecoration | ImGuiWindowFlags_NoBackground |
        ImGuiWindowFlags_AlwaysAutoResize | ImGuiWindowFlags_NoSavedSettings);

    ImGui::PushStyleColor(ImGuiCol_Button, p.fab_bg);
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, p.fab_hover);
    ImGui::PushStyleColor(ImGuiCol_Text, ImVec4(1, 1, 1, 1));
    ImGui::PushStyleVar(ImGuiStyleVar_FrameRounding, 22.0f);

    if (ImGui::Button("Fit", ImVec2(42, 42))) fit_to_width_ = !fit_to_width_;
    if (ImGui::Button("+", ImVec2(42, 42))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() * 1.15f);
    }
    if (ImGui::Button("-", ImVec2(42, 42))) {
        fit_to_width_ = false;
        engine_.request_zoom(engine_.target_zoom() / 1.15f);
    }

    ImGui::PopStyleVar();
    ImGui::PopStyleColor(3);
    ImGui::End();
}

void ReaderUI::draw_blue_light_popover() {
    ImGuiIO& io = ImGui::GetIO();
    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x - 310.0f, kHeaderHeight + 8.0f));
    ImGui::SetNextWindowSize(ImVec2(288.0f, 0.0f));

    ImGui::Begin("Blue Light Filter", &show_filter_popover_,
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings);

    ImGui::Checkbox("Enable Blue Light Filter", &filter_.enabled);
    ImGui::Separator();

    const char* names[] = { "Off", "Soft", "Reading", "Amber", "Night" };
    for (int i = 0; i < 5; ++i) {
        if (i > 0) ImGui::SameLine();
        bool active = (static_cast<int>(filter_.preset) == i);
        if (active) ImGui::PushStyleColor(ImGuiCol_Button, get_evince_palette(dark_mode_).active_peach);
        if (ImGui::Button(names[i])) {
            filter_.apply_preset(static_cast<FilterPreset>(i));
        }
        if (active) ImGui::PopStyleColor();
    }

    ImGui::Spacing();
    if (ImGui::SliderFloat("Warmth", &filter_.warmth, 0.0f, 100.0f, "%.0f%%")) {
        if (filter_.warmth > 0.5f) filter_.enabled = true;
    }
    if (ImGui::SliderFloat("Brightness", &filter_.brightness, 40.0f, 100.0f, "%.0f%%")) {
        if (filter_.brightness < 99.5f) filter_.enabled = true;
    }

    ImGui::Checkbox("Tint entire window", &filter_.tint_entire_window);
    ImGui::SameLine();
    if (ImGui::Button("Reset")) {
        filter_.reset();
    }

    ImGui::End();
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
    ImGuiIO& io = ImGui::GetIO();
    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x - 390.0f, kHeaderHeight + 8.0f));
    ImGui::SetNextWindowSize(ImVec2(372.0f, 0.0f));

    ImGui::Begin("Find Words", &show_find_bar_,
        ImGuiWindowFlags_NoResize | ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoSavedSettings);

    ImGui::SetNextItemWidth(180.0f);
    bool submit = ImGui::InputTextWithHint("##findq", "Find words...", search_buf_, sizeof(search_buf_),
        ImGuiInputTextFlags_EnterReturnsTrue);
    if (submit) {
        if (io.KeyShift) step_match(-1);
        else if (!search_matches_.empty()) step_match(1);
        else run_search();
    }
    ImGui::SameLine();
    if (ImGui::Button("Search")) run_search();
    ImGui::SameLine();
    if (ImGui::Button("<")) step_match(-1);
    ImGui::SameLine();
    if (ImGui::Button(">")) step_match(1);

    if (search_buf_[0] != '\0') {
        if (search_matches_.empty()) {
            ImGui::TextDisabled("No matches found (press Search or Enter)");
        } else {
            ImGui::TextDisabled("Match %d of %zu (Page %d)",
                active_match_idx_ + 1,
                search_matches_.size(),
                search_matches_[static_cast<size_t>(active_match_idx_)].page + 1);
        }
    }
    ImGui::End();
}

void ReaderUI::draw_copy_text_modal() {
    ImGuiIO& io = ImGui::GetIO();
    ImGui::SetNextWindowPos(ImVec2(io.DisplaySize.x * 0.5f, io.DisplaySize.y * 0.5f),
        ImGuiCond_Appearing, ImVec2(0.5f, 0.5f));
    ImGui::SetNextWindowSize(ImVec2(620.0f, 440.0f), ImGuiCond_Appearing);

    if (ImGui::Begin("Select & Copy Page Text", &show_copy_modal_, ImGuiWindowFlags_NoCollapse)) {
        if (ImGui::Button("Copy Entire Page")) {
            ImGui::SetClipboardText(page_text_buf_.c_str());
        }
        ImGui::SameLine();
        if (ImGui::Button("Refresh Current Page")) {
            page_text_buf_ = engine_.extract_page_text(current_page_ - 1);
        }
        ImGui::SameLine();
        ImGui::TextDisabled("Page %d — drag to select and press Ctrl+C", current_page_);
        ImGui::Separator();

        ImGui::InputTextMultiline("##pagetext",
            page_text_buf_.empty() ? const_cast<char*>("") : page_text_buf_.data(),
            page_text_buf_.size() + 1,
            ImVec2(-1.0f, -1.0f),
            ImGuiInputTextFlags_ReadOnly);
    }
    ImGui::End();
}

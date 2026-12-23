#pragma once

#include "blue_light_filter.h"
#include "pdf_engine.h"
#include "theme.h"

#include <functional>
#include <string>
#include <vector>

enum class SidebarTab { Thumbnails, Outline, Info };

class ReaderUI {
public:
    ReaderUI(PdfEngine& engine, HWND hwnd);

    void set_dpi_scale(float scale) { dpi_scale_ = scale > 0.5f ? scale : 1.0f; }
    void set_fonts(ImFont* regular, ImFont* bold, ImFont* small_font);
    void set_logo_texture(ID3D11ShaderResourceView* srv) { logo_srv_ = srv; }
    void set_titlebar_sync(std::function<void(bool)> fn) { sync_titlebar_ = std::move(fn); }

    AppTheme theme() const { return theme_; }
    bool dark_mode() const { return dark_mode_; }

    void load_state();
    void save_state() const;
    void open_file_dialog();
    void on_file_dropped(const std::string& path);

    void render_frame();

private:
    enum class VectorIcon {
        Sidebar,
        OpenFile,
        Search,
        Copy,
        Moon,
        Sun,
        Eye,
        Settings,
        Grid,
        Outline,
        Info,
        FitWidth,
        Plus,
        Minus,
        ChevronLeft,
        ChevronRight,
        Close,
        Check
    };

    float px(float v) const { return v * dpi_scale_; }
    void apply_theme();
    bool icon_button(const char* id, VectorIcon icon, float size, bool active, const char* tooltip,
                     ImVec4 bg_override = ImVec4(0, 0, 0, 0),
                     ImVec4 hover_override = ImVec4(0, 0, 0, 0),
                     ImVec4 icon_color_override = ImVec4(0, 0, 0, 0),
                     float rounding = 8.0f);
    void draw_vector_icon(ImDrawList* dl, VectorIcon icon, ImVec2 center, float radius, ImU32 col);

    void draw_top_toolbar(float width);
    void draw_sidebar(float height);
    void draw_viewport(float width, float height);
    void draw_empty_state(ImVec2 vp_pos, float width, float height);
    void draw_floating_zoom_controls(ImVec2 vp_pos, ImVec2 vp_size);
    void draw_blue_light_popover();
    void draw_find_bar();
    void draw_copy_text_modal();
    void draw_settings_modal();

    void run_search();
    void step_match(int delta);
    void open_copy_text_modal();
    void jump_to_page(int page_1_based);

    PdfEngine& engine_;
    HWND hwnd_;
    float dpi_scale_ = 1.0f;

    ImFont* font_regular_ = nullptr;
    ImFont* font_bold_    = nullptr;
    ImFont* font_small_   = nullptr;
    ID3D11ShaderResourceView* logo_srv_ = nullptr;
    std::function<void(bool)> sync_titlebar_;

    AppTheme theme_ = AppTheme::Ember;
    bool dark_mode_ = false;
    bool sidebar_open_ = false; // Hidden on empty screen; auto-opens when a PDF loads
    bool show_filter_popover_ = false;
    bool show_find_bar_ = false;
    bool show_copy_modal_ = false;
    bool show_settings_modal_ = false;
    SidebarTab sidebar_tab_ = SidebarTab::Thumbnails;

    BlueLightFilter filter_;

    char search_buf_[128] = "";
    std::vector<SearchMatch> search_matches_;
    int active_match_idx_ = -1;
    std::string page_text_buf_;

    std::string last_file_path_;
    int last_file_page_ = 1;

    int current_page_ = 1; // 1-indexed for display
    char page_input_buf_[16] = "1";
    int pending_scroll_page_ = -1;
    bool fit_to_width_ = false;
    float last_viewport_width_ = 900.0f;
};

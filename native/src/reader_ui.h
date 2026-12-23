#pragma once

#include "blue_light_filter.h"
#include "pdf_engine.h"

#include <string>
#include <vector>

enum class SidebarTab { Thumbnails, Outline, Bookmarks, About };

class ReaderUI {
public:
    ReaderUI(PdfEngine& engine, HWND hwnd);

    void load_state();
    void save_state() const;
    void open_file_dialog();
    void on_file_dropped(const std::string& path);

    void render_frame();

private:
    void draw_top_toolbar(float width);
    void draw_sidebar(float height);
    void draw_viewport(float width, float height);
    void draw_floating_zoom_controls(ImVec2 vp_pos, ImVec2 vp_size);
    void draw_blue_light_popover();
    void draw_find_bar();
    void draw_copy_text_modal();
    void run_search();
    void step_match(int delta);
    void open_copy_text_modal();
    void jump_to_page(int page_1_based);

    PdfEngine& engine_;
    HWND hwnd_;

    bool dark_mode_ = false;
    bool sidebar_open_ = true;
    bool show_filter_popover_ = false;
    bool show_find_bar_ = false;
    bool show_copy_modal_ = false;
    SidebarTab sidebar_tab_ = SidebarTab::Thumbnails;

    BlueLightFilter filter_;

    char search_buf_[128] = "";
    std::vector<SearchMatch> search_matches_;
    int active_match_idx_ = -1;
    std::string page_text_buf_;

    int current_page_ = 1; // 1-indexed for display
    char page_input_buf_[16] = "1";
    int pending_scroll_page_ = -1;
    bool fit_to_width_ = false;
    float last_viewport_width_ = 900.0f;
};

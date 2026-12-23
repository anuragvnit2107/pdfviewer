#pragma once

#include "imgui.h"

struct ReaderPalette {
    ImVec4 header_bg;
    ImVec4 header_accent_line;
    ImVec4 sidebar_bg;
    ImVec4 canvas_bg;
    ImVec4 surface_hover;
    ImVec4 active_peach;
    ImVec4 accent;
    ImVec4 text_primary;
    ImVec4 text_muted;
    ImVec4 border;
    ImVec4 fab_bg;
    ImVec4 fab_hover;
};

inline ReaderPalette get_evince_palette(bool dark_mode) {
    if (dark_mode) {
        return {
            ImVec4(0.090f, 0.102f, 0.129f, 1.0f), // #171A21 header
            ImVec4(0.918f, 0.345f, 0.149f, 0.85f),// #EA5826 accent rule
            ImVec4(0.075f, 0.086f, 0.110f, 1.0f), // #13161C sidebar
            ImVec4(0.063f, 0.071f, 0.090f, 1.0f), // #101217 canvas
            ImVec4(0.145f, 0.165f, 0.212f, 1.0f), // hover
            ImVec4(0.247f, 0.145f, 0.106f, 1.0f), // dark peach active tint
            ImVec4(0.945f, 0.420f, 0.220f, 1.0f), // coral accent
            ImVec4(0.925f, 0.933f, 0.949f, 1.0f), // primary text
            ImVec4(0.600f, 0.635f, 0.700f, 1.0f), // muted text
            ImVec4(0.173f, 0.196f, 0.247f, 1.0f), // hairline border
            ImVec4(0.125f, 0.157f, 0.220f, 1.0f), // floating zoom button
            ImVec4(0.184f, 0.224f, 0.306f, 1.0f),
        };
    }

    // Light palette matching the Evince screenshots
    return {
        ImVec4(0.996f, 0.984f, 0.969f, 1.0f), // #FEFBF7 warm header
        ImVec4(0.863f, 0.149f, 0.149f, 1.0f), // crisp red hairline divider
        ImVec4(0.976f, 0.957f, 0.933f, 1.0f), // #F9F4EE warm sidebar
        ImVec4(0.965f, 0.953f, 0.937f, 1.0f), // #F6F3EF reading canvas
        ImVec4(0.933f, 0.910f, 0.882f, 1.0f), // hover
        ImVec4(0.992f, 0.914f, 0.882f, 1.0f), // #FDE9E1 active peach
        ImVec4(0.918f, 0.345f, 0.149f, 1.0f), // #EA5826 coral/orange
        ImVec4(0.110f, 0.098f, 0.090f, 1.0f), // #1C1917 ink
        ImVec4(0.450f, 0.425f, 0.405f, 1.0f), // muted ink
        ImVec4(0.902f, 0.875f, 0.843f, 1.0f), // warm hairline border
        ImVec4(0.102f, 0.129f, 0.188f, 1.0f), // #1A2130 deep slate FAB
        ImVec4(0.165f, 0.204f, 0.286f, 1.0f),
    };
}

inline void apply_evince_imgui_style(bool dark_mode) {
    ImGuiStyle& s = ImGui::GetStyle();
    const ReaderPalette p = get_evince_palette(dark_mode);

    s.WindowRounding = 0.0f;
    s.PopupRounding = 12.0f;
    s.FrameRounding = 8.0f;
    s.GrabRounding = 8.0f;
    s.ScrollbarSize = 10.0f;
    s.ScrollbarRounding = 9.0f;
    s.WindowBorderSize = 0.0f;
    s.PopupBorderSize = 1.0f;
    s.FramePadding = ImVec2(10.0f, 6.0f);
    s.ItemSpacing = ImVec2(8.0f, 8.0f);

    ImVec4* c = s.Colors;
    c[ImGuiCol_WindowBg] = p.canvas_bg;
    c[ImGuiCol_PopupBg] = dark_mode ? ImVec4(0.11f, 0.125f, 0.16f, 0.99f) : ImVec4(1, 1, 1, 0.99f);
    c[ImGuiCol_Border] = p.border;
    c[ImGuiCol_Text] = p.text_primary;
    c[ImGuiCol_TextDisabled] = p.text_muted;
    c[ImGuiCol_FrameBg] = dark_mode ? ImVec4(0.14f, 0.16f, 0.20f, 1.0f) : ImVec4(0.92f, 0.90f, 0.88f, 1.0f);
    c[ImGuiCol_FrameBgHovered] = p.surface_hover;
    c[ImGuiCol_Button] = ImVec4(0, 0, 0, 0);
    c[ImGuiCol_ButtonHovered] = p.surface_hover;
    c[ImGuiCol_ButtonActive] = p.active_peach;
    c[ImGuiCol_SliderGrab] = p.accent;
    c[ImGuiCol_SliderGrabActive] = p.accent;
    c[ImGuiCol_CheckMark] = p.accent;
}

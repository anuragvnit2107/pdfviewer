#pragma once

#include "imgui.h"

enum class AppTheme {
    Classic = 0,
    Ember   = 1,
    Indigo  = 2,
    Emerald = 3
};

struct ReaderPalette {
    ImVec4 app_bg;
    ImVec4 header_bg;
    ImVec4 sidebar_bg;
    ImVec4 surface;
    ImVec4 surface_muted;
    ImVec4 surface_active;
    ImVec4 surface_hover;
    ImVec4 border;
    ImVec4 accent;
    ImVec4 accent_hover;
    ImVec4 accent_soft;
    ImVec4 text_primary;
    ImVec4 text_muted;
    ImVec4 fab_bg;
    ImVec4 fab_hover;
    ImVec4 selection_bg;
    ImVec4 accent_grad_start;
    ImVec4 accent_grad_mid;
    ImVec4 accent_grad_end;
    bool   has_accent_line;
};

inline const char* get_theme_name(AppTheme theme) {
    switch (theme) {
        case AppTheme::Classic: return "Classic";
        case AppTheme::Ember:   return "Ember";
        case AppTheme::Indigo:  return "Indigo";
        case AppTheme::Emerald: return "Emerald";
    }
    return "Ember";
}

inline const char* get_theme_subtitle(AppTheme theme) {
    switch (theme) {
        case AppTheme::Classic: return "Clean slate & blue";
        case AppTheme::Ember:   return "Orange logo palette";
        case AppTheme::Indigo:  return "Electric #635bff";
        case AppTheme::Emerald: return "Calm forest green";
    }
    return "Orange logo palette";
}

inline ImVec4 rgba_hex(unsigned int hex, float alpha = 1.0f) {
    float r = static_cast<float>((hex >> 16) & 0xFFu) / 255.0f;
    float g = static_cast<float>((hex >> 8) & 0xFFu) / 255.0f;
    float b = static_cast<float>(hex & 0xFFu) / 255.0f;
    return ImVec4(r, g, b, alpha);
}

inline ReaderPalette get_theme_palette(AppTheme theme, bool dark_mode) {
    if (theme == AppTheme::Classic) {
        if (dark_mode) {
            return {
                rgba_hex(0x19191C), // app_bg
                rgba_hex(0x1E1E22), // header_bg
                rgba_hex(0x242428), // sidebar_bg
                rgba_hex(0x2A2A2E), // surface
                rgba_hex(0x323238), // surface_muted
                rgba_hex(0x3A3A40), // surface_active
                rgba_hex(0x303036), // surface_hover
                rgba_hex(0x27272A), // border
                rgba_hex(0x3584E4), // accent
                rgba_hex(0x4A93EA), // accent_hover
                rgba_hex(0x3584E4, 0.22f),
                rgba_hex(0xF4F4F5), // text_primary
                rgba_hex(0xA1A1AA), // text_muted
                rgba_hex(0x454549, 0.92f),
                rgba_hex(0x2D2D30),
                rgba_hex(0x60A5FA, 0.35f),
                rgba_hex(0x3584E4), rgba_hex(0x3584E4), rgba_hex(0x62A0EA),
                false
            };
        }
        return {
            rgba_hex(0xF6F6F7),
            rgba_hex(0xFAFAFB),
            rgba_hex(0xF2F2F4),
            rgba_hex(0xFFFFFF),
            rgba_hex(0xE4E4E7),
            rgba_hex(0xDEDEE2),
            rgba_hex(0xE8E8EC),
            rgba_hex(0xD4D4D8, 0.85f),
            rgba_hex(0x3584E4),
            rgba_hex(0x2A71C7),
            rgba_hex(0x3584E4, 0.14f),
            rgba_hex(0x18181B),
            rgba_hex(0x6B7280),
            rgba_hex(0x454549, 0.90f),
            rgba_hex(0x2D2D30),
            rgba_hex(0x3584E4, 0.30f),
            rgba_hex(0x3584E4), rgba_hex(0x3584E4), rgba_hex(0x62A0EA),
            false
        };
    }

    if (theme == AppTheme::Indigo) {
        if (dark_mode) {
            return {
                rgba_hex(0x0C0C1F),
                rgba_hex(0x111129),
                rgba_hex(0x151531),
                rgba_hex(0x1B1B3D),
                rgba_hex(0x22224A),
                rgba_hex(0x635BFF, 0.26f),
                rgba_hex(0x252554),
                rgba_hex(0x2D2D61),
                rgba_hex(0x7A73FF),
                rgba_hex(0x908AFF),
                rgba_hex(0x7A73FF, 0.20f),
                rgba_hex(0xF2F1FF),
                rgba_hex(0x9E9AC8),
                rgba_hex(0x635BFF, 0.92f),
                rgba_hex(0x7A73FF),
                rgba_hex(0x7A73FF, 0.36f),
                rgba_hex(0x4338CA), rgba_hex(0x635BFF), rgba_hex(0x8B5CF6),
                true
            };
        }
        return {
            rgba_hex(0xF4F4FC),
            rgba_hex(0xFBFBFE),
            rgba_hex(0xEEEDF9),
            rgba_hex(0xFFFFFF),
            rgba_hex(0xE3E2F4),
            rgba_hex(0x635BFF, 0.14f),
            rgba_hex(0xE7E5F7),
            rgba_hex(0xC4C1E8, 0.85f),
            rgba_hex(0x635BFF),
            rgba_hex(0x4E46E5),
            rgba_hex(0x635BFF, 0.11f),
            rgba_hex(0x171447),
            rgba_hex(0x625E8A),
            rgba_hex(0x181642, 0.92f),
            rgba_hex(0x635BFF),
            rgba_hex(0x635BFF, 0.28f),
            rgba_hex(0x4338CA), rgba_hex(0x635BFF), rgba_hex(0x8B5CF6),
            true
        };
    }

    if (theme == AppTheme::Emerald) {
        if (dark_mode) {
            return {
                rgba_hex(0x071411),
                rgba_hex(0x0A1C17),
                rgba_hex(0x0D221C),
                rgba_hex(0x112B24),
                rgba_hex(0x16362D),
                rgba_hex(0x10B981, 0.24f),
                rgba_hex(0x193D33),
                rgba_hex(0x204A3E),
                rgba_hex(0x10B981),
                rgba_hex(0x34D399),
                rgba_hex(0x10B981, 0.20f),
                rgba_hex(0xECFDF5),
                rgba_hex(0x84B3A4),
                rgba_hex(0x059669, 0.92f),
                rgba_hex(0x10B981),
                rgba_hex(0x10B981, 0.34f),
                rgba_hex(0x047857), rgba_hex(0x059669), rgba_hex(0x10B981),
                true
            };
        }
        return {
            rgba_hex(0xF1F7F5),
            rgba_hex(0xF8FCFA),
            rgba_hex(0xE9F3EF),
            rgba_hex(0xFFFFFF),
            rgba_hex(0xDBE9E3),
            rgba_hex(0x059669, 0.14f),
            rgba_hex(0xE1EFE9),
            rgba_hex(0xB6D4C7, 0.85f),
            rgba_hex(0x059669),
            rgba_hex(0x047857),
            rgba_hex(0x059669, 0.11f),
            rgba_hex(0x06392A),
            rgba_hex(0x4E7367),
            rgba_hex(0x063024, 0.92f),
            rgba_hex(0x059669),
            rgba_hex(0x10B981, 0.28f),
            rgba_hex(0x047857), rgba_hex(0x059669), rgba_hex(0x10B981),
            true
        };
    }

    // Default: Ember (orange/red logo palette matching the user's default screen)
    if (dark_mode) {
        return {
            rgba_hex(0x080818),
            rgba_hex(0x0C0C24),
            rgba_hex(0x10102C),
            rgba_hex(0x151536),
            rgba_hex(0x1C1C42),
            rgba_hex(0xFF3500, 0.24f),
            rgba_hex(0x1E1E47),
            rgba_hex(0x252552),
            rgba_hex(0xFF5500),
            rgba_hex(0xFF7024),
            rgba_hex(0xFF5500, 0.20f),
            rgba_hex(0xFFF3EE),
            rgba_hex(0xA69BB8),
            rgba_hex(0xE02401, 0.92f),
            rgba_hex(0xFF5500),
            rgba_hex(0xFF8500, 0.34f),
            rgba_hex(0xFF001B), rgba_hex(0xFF2B00), rgba_hex(0xFF8500),
            true
        };
    }
    return {
        rgba_hex(0xF7F3F1),
        rgba_hex(0xFDFAF8),
        rgba_hex(0xF3ECE8),
        rgba_hex(0xFFFFFF),
        rgba_hex(0xEBE0DA),
        rgba_hex(0xFFE2D6),
        rgba_hex(0xEFE3DC),
        rgba_hex(0xD6C0B6, 0.85f),
        rgba_hex(0xE02401),
        rgba_hex(0xBE1E00),
        rgba_hex(0xFF2B00, 0.12f),
        rgba_hex(0x05052F),
        rgba_hex(0x6E6266),
        rgba_hex(0x05052F, 0.90f),
        rgba_hex(0xE02401),
        rgba_hex(0xFF6600, 0.28f),
        rgba_hex(0xFF001B), rgba_hex(0xFF2B00), rgba_hex(0xFF8500),
        true
    };
}

inline void apply_pdf_viewer_style(AppTheme theme, bool dark_mode, float dpi_scale = 1.0f) {
    ImGuiStyle& s = ImGui::GetStyle();
    s = ImGuiStyle(); // Reset cleanly before scaling
    const ReaderPalette p = get_theme_palette(theme, dark_mode);

    s.WindowRounding    = 0.0f;
    s.ChildRounding     = 0.0f;
    s.PopupRounding     = 12.0f;
    s.FrameRounding     = 8.0f;
    s.GrabRounding      = 8.0f;
    s.ScrollbarSize     = 10.0f;
    s.ScrollbarRounding = 9.0f;
    s.WindowBorderSize  = 0.0f;
    s.ChildBorderSize   = 0.0f;
    s.PopupBorderSize   = 1.0f;
    s.FrameBorderSize   = 0.0f;
    s.FramePadding      = ImVec2(10.0f, 6.0f);
    s.ItemSpacing       = ImVec2(8.0f, 8.0f);
    s.WindowPadding     = ImVec2(14.0f, 14.0f);
    s.ScaleAllSizes(dpi_scale);

    ImVec4* c = s.Colors;
    c[ImGuiCol_WindowBg]            = p.app_bg;
    c[ImGuiCol_ChildBg]             = ImVec4(0, 0, 0, 0);
    c[ImGuiCol_PopupBg]             = p.surface;
    c[ImGuiCol_Border]              = p.border;
    c[ImGuiCol_Text]                = p.text_primary;
    c[ImGuiCol_TextDisabled]        = p.text_muted;
    c[ImGuiCol_FrameBg]             = p.surface_muted;
    c[ImGuiCol_FrameBgHovered]      = p.surface_hover;
    c[ImGuiCol_FrameBgActive]       = p.surface_active;
    c[ImGuiCol_Button]              = ImVec4(0, 0, 0, 0);
    c[ImGuiCol_ButtonHovered]       = p.surface_hover;
    c[ImGuiCol_ButtonActive]        = p.surface_active;
    c[ImGuiCol_Header]              = p.surface_active;
    c[ImGuiCol_HeaderHovered]       = p.surface_hover;
    c[ImGuiCol_HeaderActive]        = p.accent_soft;
    c[ImGuiCol_SliderGrab]          = p.accent;
    c[ImGuiCol_SliderGrabActive]    = p.accent_hover;
    c[ImGuiCol_CheckMark]           = p.accent;
    c[ImGuiCol_Separator]           = p.border;
    c[ImGuiCol_ScrollbarBg]         = ImVec4(0, 0, 0, 0);
    c[ImGuiCol_ScrollbarGrab]       = dark_mode ? rgba_hex(0xFFFFFF, 0.22f) : rgba_hex(0x18181B, 0.18f);
    c[ImGuiCol_ScrollbarGrabHovered]= dark_mode ? rgba_hex(0xFFFFFF, 0.36f) : rgba_hex(0x18181B, 0.32f);
    c[ImGuiCol_ScrollbarGrabActive] = p.accent;
    c[ImGuiCol_TextSelectedBg]      = p.selection_bg;
    c[ImGuiCol_TitleBg]             = p.header_bg;
    c[ImGuiCol_TitleBgActive]       = p.header_bg;
    c[ImGuiCol_ModalWindowDimBg]    = rgba_hex(0x000000, dark_mode ? 0.56f : 0.34f);
}

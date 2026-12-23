#pragma once

#include "imgui.h"
#include <algorithm>

enum class FilterPreset { Off = 0, Soft, Reading, Amber, Night };

struct BlueLightFilter {
    bool enabled = false;
    FilterPreset preset = FilterPreset::Off;
    float warmth = 0.0f;       // 0.0f .. 100.0f
    float brightness = 95.0f;  // 40.0f .. 100.0f
    bool tint_entire_window = false;

    void apply_preset(FilterPreset p) {
        preset = p;
        switch (p) {
            case FilterPreset::Off:     enabled = false; warmth = 0.0f;  brightness = 100.0f; break;
            case FilterPreset::Soft:    enabled = true;  warmth = 22.0f; brightness = 95.0f;  break;
            case FilterPreset::Reading: enabled = true;  warmth = 42.0f; brightness = 90.0f;  break;
            case FilterPreset::Amber:   enabled = true;  warmth = 68.0f; brightness = 82.0f;  break;
            case FilterPreset::Night:   enabled = true;  warmth = 88.0f; brightness = 68.0f;  break;
        }
    }

    void reset() {
        enabled = false;
        preset = FilterPreset::Off;
        warmth = 0.0f;
        brightness = 95.0f;
        tint_entire_window = false;
    }

    // Draws a zero-cost tinted overlay directly via ImDrawList (no extra VRAM texture).
    void draw_overlay(ImVec2 min_pos, ImVec2 max_pos) const {
        if (!enabled) return;

        ImDrawList* dl = tint_entire_window
            ? ImGui::GetForegroundDrawList()
            : ImGui::GetWindowDrawList();

        if (warmth > 0.5f) {
            float alpha = std::clamp((warmth / 100.0f) * 0.34f, 0.0f, 0.34f);
            ImU32 amber = ImGui::ColorConvertFloat4ToU32(ImVec4(1.0f, 0.596f, 0.18f, alpha));
            dl->AddRectFilled(min_pos, max_pos, amber);
        }

        if (brightness < 99.5f) {
            float dim = std::clamp(1.0f - (brightness / 100.0f), 0.0f, 0.60f);
            ImU32 shade = ImGui::ColorConvertFloat4ToU32(ImVec4(0.0f, 0.0f, 0.0f, dim));
            dl->AddRectFilled(min_pos, max_pos, shade);
        }
    }
};

import { useEffect, useState } from 'react';
import {
  AlignJustify,
  BookOpen,
  Check,
  ChevronDown,
  Contrast,
  Cpu,
  Eye,
  Keyboard,
  Moon,
  Palette,
  Sun,
  X,
} from 'lucide-react';
import {
  MEMORY_PROFILES,
  THEME_DEFINITIONS,
  type MemoryProfile,
  type ThemeId,
} from '../data/themes';
import { AppLogo } from './PdfBrandMark';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  theme: ThemeId;
  memoryProfile: MemoryProfile;
  continuousScroll: boolean;
  dualPage: boolean;
  invertColors: boolean;
  blueLightActive: boolean;
  onClose: () => void;
  onSetDarkMode: (dark: boolean) => void;
  onSetTheme: (theme: ThemeId) => void;
  onSetMemoryProfile: (profile: MemoryProfile) => void;
  onToggleContinuous: () => void;
  onToggleDualPage: () => void;
  onToggleInvertColors: () => void;
  onOpenBlueLightFilter: () => void;
}

export function SettingsModal({
  open,
  darkMode,
  theme,
  memoryProfile,
  continuousScroll,
  dualPage,
  invertColors,
  blueLightActive,
  onClose,
  onSetDarkMode,
  onSetTheme,
  onSetMemoryProfile,
  onToggleContinuous,
  onToggleDualPage,
  onToggleInvertColors,
  onOpenBlueLightFilter,
}: SettingsModalProps) {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1.5px] flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="theme-surface border w-full max-w-[496px] max-h-[88vh] rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.28)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b theme-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <AppLogo className="h-6 w-6" />
            <h2 className="text-[15px] font-semibold theme-brand-text">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#71717A] dark:text-[#A1A1AA] theme-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable content body matching Images 3 & 4 */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {/* Appearance: Light Mode / Dark Mode segmented control */}
          <section>
            <h3 className="text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA] mb-2">
              Appearance
            </h3>
            <div className="theme-surface-muted p-1 rounded-xl grid grid-cols-2 gap-1">
              <button
                type="button"
                aria-pressed={!darkMode}
                onClick={() => onSetDarkMode(false)}
                className={`h-9 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer theme-focus ${
                  !darkMode
                    ? 'theme-surface theme-brand-text shadow-sm'
                    : 'text-[#52525B] dark:text-[#A1A1AA] theme-hover'
                }`}
              >
                <Sun className="w-4 h-4" />
                Light Mode
              </button>
              <button
                type="button"
                aria-pressed={darkMode}
                onClick={() => onSetDarkMode(true)}
                className={`h-9 rounded-lg text-[13px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer theme-focus ${
                  darkMode
                    ? 'theme-surface theme-brand-text shadow-sm'
                    : 'text-[#52525B] dark:text-[#A1A1AA] theme-hover'
                }`}
              >
                <Moon className="w-4 h-4" />
                Dark Mode
              </button>
            </div>
          </section>

          {/* Color Theme: 2x2 grid of theme cards */}
          <section>
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA] mb-2.5">
              <Palette className="w-3.5 h-3.5" />
              <span>Color Theme</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {THEME_DEFINITIONS.map((item) => {
                const isActive = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    data-theme-card={item.id}
                    onClick={() => onSetTheme(item.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer theme-focus ${
                      isActive
                        ? 'theme-accent-soft theme-ring border-transparent'
                        : 'theme-surface theme-hover'
                    }`}
                  >
                    {/* 28x28 rounded-md gradient swatch with centered 10x10 darkDot */}
                    <span
                      className="w-7 h-7 rounded-md shrink-0 flex items-center justify-center shadow-inner"
                      style={{ background: item.swatch }}
                      aria-hidden="true"
                    >
                      <span
                        className="w-[10px] h-[10px] rounded-full border border-white/60"
                        style={{ backgroundColor: item.darkDot }}
                      />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold theme-brand-text leading-tight">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#71717A] dark:text-[#A1A1AA] truncate mt-0.5">
                        {item.description}
                      </div>
                    </div>

                    {isActive && (
                      <Check className="w-4 h-4 shrink-0 theme-accent-text" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Memory & Performance 3-option segmented selector */}
          <section>
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA] mb-2.5">
              <Cpu className="w-3.5 h-3.5" />
              <span>Memory &amp; Performance</span>
            </div>

            <div className="theme-surface-muted p-1 rounded-xl grid grid-cols-3 gap-1">
              {MEMORY_PROFILES.map((profile) => {
                const isActive = profile.id === memoryProfile;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSetMemoryProfile(profile.id)}
                    className={`py-2 px-1.5 rounded-lg text-center transition-all cursor-pointer theme-focus ${
                      isActive
                        ? 'theme-surface theme-brand-text shadow-sm'
                        : 'text-[#52525B] dark:text-[#A1A1AA] theme-hover'
                    }`}
                  >
                    <div className="text-[12.5px] font-semibold leading-tight">
                      {profile.label}
                    </div>
                    <div className="text-[10.5px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5 leading-tight">
                      {profile.caption}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
              Off-screen pages, thumbnails, and inactive PDF canvases are automatically unloaded
              from memory while keeping smooth scrolling active.
            </p>
          </section>

          {/* Reading Preferences */}
          <section>
            <h3 className="text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA] mb-1.5">
              Reading Preferences
            </h3>

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={onToggleContinuous}
                className="w-full px-2.5 py-2.5 rounded-lg flex items-center justify-between text-[13px] theme-hover transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 theme-brand-text">
                  <AlignJustify className="w-4 h-4 opacity-70" />
                  Continuous Scroll
                </span>
                <span
                  className={`text-[12.5px] font-semibold ${
                    continuousScroll ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {continuousScroll ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleDualPage}
                className="w-full px-2.5 py-2.5 rounded-lg flex items-center justify-between text-[13px] theme-hover transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 theme-brand-text">
                  <BookOpen className="w-4 h-4 opacity-70" />
                  Dual Page View
                </span>
                <span
                  className={`text-[12.5px] font-semibold ${
                    dualPage ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {dualPage ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleInvertColors}
                className={`w-full px-2.5 py-2.5 rounded-lg flex items-center justify-between text-[13px] transition-colors cursor-pointer ${
                  invertColors ? 'theme-accent-soft' : 'theme-hover'
                }`}
              >
                <span className="flex items-center gap-2.5 theme-brand-text">
                  <Contrast className="w-4 h-4 opacity-70" />
                  Inverted PDF Colors (Night)
                </span>
                <span
                  className={`text-[12.5px] font-semibold ${
                    invertColors ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {invertColors ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBlueLightFilter();
                }}
                className="w-full px-2.5 py-2.5 rounded-lg flex items-center justify-between text-[13px] theme-hover transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 theme-brand-text">
                  <Eye className="w-4 h-4 opacity-70" />
                  Blue Light Filter
                </span>
                <span
                  className={`text-[12.5px] font-semibold ${
                    blueLightActive ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {blueLightActive ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </section>

          {/* Keyboard Shortcuts collapsible footer section */}
          <section className="pt-2 border-t theme-border">
            <button
              type="button"
              aria-expanded={shortcutsOpen}
              onClick={() => setShortcutsOpen((v) => !v)}
              className="w-full px-2 py-2 rounded-lg flex items-center justify-between text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA] theme-hover cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Keyboard className="w-4 h-4" />
                Keyboard Shortcuts
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${shortcutsOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {shortcutsOpen && (
              <div className="mt-2 px-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px] text-[#52525B] dark:text-[#A1A1AA]">
                <div className="flex justify-between gap-2">
                  <span>Open PDF</span>
                  <kbd className="font-code opacity-80">Ctrl+O</kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Blue Light Filter</span>
                  <kbd className="font-code opacity-80">Ctrl+B</kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Jump to page</span>
                  <kbd className="font-code opacity-80">Ctrl+G</kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Zoom in / out</span>
                  <kbd className="font-code opacity-80">Ctrl +/− </kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Presentation</span>
                  <kbd className="font-code opacity-80">F5</kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Close dialog</span>
                  <kbd className="font-code opacity-80">Esc</kbd>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer with Done button */}
        <div className="px-5 py-3 border-t theme-border flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="theme-accent-bg theme-focus px-5 py-2 rounded-lg text-white text-[13px] font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

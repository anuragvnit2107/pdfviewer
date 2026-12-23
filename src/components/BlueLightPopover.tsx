import { useEffect, useRef } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import {
  BLUE_LIGHT_PRESETS,
  formatWarmthLabel,
  getPresetSettings,
  type BlueLightPresetId,
  type BlueLightSettings,
} from '../utils/readerLogic';

interface BlueLightPopoverProps {
  open: boolean;
  settings: BlueLightSettings;
  onChange: (next: BlueLightSettings) => void;
  onReset: () => void;
  onClose: () => void;
}

export function BlueLightPopover({
  open,
  settings,
  onChange,
  onReset,
  onClose,
}: BlueLightPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      if (target.closest('[data-blf-toggle]')) return;
      onClose();
    }
    window.addEventListener('mousedown', handlePointerDown);
    return () => window.removeEventListener('mousedown', handlePointerDown);
  }, [open, onClose]);

  if (!open) return null;

  const warmthPct = settings.warmth;
  const brightnessPct = Math.round(((settings.brightness - 40) / 60) * 100);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Blue Light Filter settings"
      className="fixed top-[58px] right-4 z-50 w-[308px] rounded-2xl theme-surface border shadow-[0_14px_38px_rgba(0,0,0,0.18)] p-4 theme-brand-text"
    >
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <Eye className="w-4 h-4 opacity-70" />
          <span className="text-[14px] font-semibold tracking-tight">Blue Light Filter</span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Toggle Blue Light Filter"
          onClick={() => {
            if (settings.enabled) {
              onChange({ ...settings, enabled: false });
            } else {
              const warmth = settings.warmth > 0 ? settings.warmth : 22;
              onChange({
                ...settings,
                enabled: true,
                warmth,
                preset: settings.preset === 'off' ? 'soft' : settings.preset,
              });
            }
          }}
          className={`relative inline-flex h-[22px] w-[40px] shrink-0 items-center rounded-full transition-colors cursor-pointer theme-focus ${
            settings.enabled ? 'theme-accent-bg' : 'theme-surface-muted'
          }`}
        >
          <span
            className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${
              settings.enabled ? 'translate-x-[20px]' : 'translate-x-[2px]'
            }`}
          />
        </button>
      </div>

      {/* Segmented presets bar */}
      <div className="grid grid-cols-5 gap-1 p-1 rounded-xl theme-surface-muted mb-4">
        {BLUE_LIGHT_PRESETS.map((preset) => {
          const isActive =
            (preset.id === 'off' && !settings.enabled) ||
            (settings.enabled && settings.preset === preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(getPresetSettings(preset.id as BlueLightPresetId, settings))}
              className={`py-1.5 px-1 text-[11.5px] font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer theme-focus ${
                isActive
                  ? 'theme-surface theme-brand-text shadow-sm'
                  : 'text-[#71717A] dark:text-[#A1A1AA] theme-hover'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Warmth slider */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[12px] mb-2">
          <label htmlFor="blf-warmth" className="opacity-80 font-medium">
            Warmth
          </label>
          <span className="text-[#71717A] dark:text-[#A1A1AA] tabular-nums">
            {settings.enabled ? formatWarmthLabel(settings.warmth) : 'Off'}
          </span>
        </div>
        <input
          id="blf-warmth"
          type="range"
          min={0}
          max={100}
          value={settings.warmth}
          onChange={(e) => {
            const value = Number(e.target.value);
            onChange({
              ...settings,
              warmth: value,
              enabled: value > 0 || settings.brightness < 100,
              preset: value === 0 ? 'off' : settings.preset === 'off' ? 'soft' : settings.preset,
            });
          }}
          className="evince-slider w-full"
          style={{
            background: `linear-gradient(to right, #F59E0B 0%, #F59E0B ${warmthPct}%, var(--surface-muted) ${warmthPct}%, var(--surface-muted) 100%)`,
          }}
        />
      </div>

      {/* Brightness slider */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[12px] mb-2">
          <label htmlFor="blf-brightness" className="opacity-80 font-medium">
            Brightness
          </label>
          <span className="text-[#71717A] dark:text-[#A1A1AA] tabular-nums">
            {settings.brightness}%
          </span>
        </div>
        <input
          id="blf-brightness"
          type="range"
          min={40}
          max={100}
          value={settings.brightness}
          onChange={(e) => {
            const value = Number(e.target.value);
            onChange({
              ...settings,
              brightness: value,
              enabled: value < 100 || settings.warmth > 0,
            });
          }}
          className="evince-slider w-full"
          style={{
            background: `linear-gradient(to right, #64748B 0%, #64748B ${brightnessPct}%, var(--surface-muted) ${brightnessPct}%, var(--surface-muted) 100%)`,
          }}
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        <label className="flex items-center gap-2 text-[12.5px] opacity-85 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.tintEntireWindow}
            onChange={(e) => onChange({ ...settings, tintEntireWindow: e.target.checked })}
            className="h-3.5 w-3.5 rounded cursor-pointer"
            style={{ accentColor: 'var(--accent)' }}
          />
          Tint entire window
        </label>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#71717A] dark:text-[#A1A1AA] hover:opacity-100 theme-brand-text transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>
    </div>
  );
}

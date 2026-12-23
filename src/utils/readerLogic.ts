export type BlueLightPresetId = 'off' | 'soft' | 'reading' | 'amber' | 'night';

export interface BlueLightSettings {
  enabled: boolean;
  preset: BlueLightPresetId;
  warmth: number; // 0..100
  brightness: number; // 40..100
  tintEntireWindow: boolean;
}

export interface BlueLightPreset {
  id: BlueLightPresetId;
  label: string;
  warmth: number;
  brightness: number;
}

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3.0;
export const ZOOM_STEP = 1.15;

export const BLUE_LIGHT_PRESETS: BlueLightPreset[] = [
  { id: 'off', label: 'Off', warmth: 0, brightness: 100 },
  { id: 'soft', label: 'Soft', warmth: 22, brightness: 95 },
  { id: 'reading', label: 'Reading', warmth: 42, brightness: 90 },
  { id: 'amber', label: 'Amber', warmth: 68, brightness: 82 },
  { id: 'night', label: 'Night', warmth: 88, brightness: 68 },
];

export const DEFAULT_BLUE_LIGHT: BlueLightSettings = {
  enabled: false,
  preset: 'off',
  warmth: 0,
  brightness: 95,
  tintEntireWindow: false,
};

export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(totalPages) || totalPages <= 0) return 1;
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(Math.round(page), totalPages));
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(ZOOM_MIN, Math.min(Math.round(zoom * 100) / 100, ZOOM_MAX));
}

export function stepZoom(current: number, direction: 'in' | 'out'): number {
  const next = direction === 'in' ? current * ZOOM_STEP : current / ZOOM_STEP;
  return clampZoom(next);
}

export function computeFitToWidthZoom(
  containerWidth: number,
  naturalPageWidth: number,
  horizontalPadding = 64
): number {
  if (containerWidth <= 0 || naturalPageWidth <= 0) return 1;
  const available = Math.max(160, containerWidth - horizontalPadding);
  return clampZoom(available / naturalPageWidth);
}

export function computeFitToPageZoom(
  containerWidth: number,
  containerHeight: number,
  naturalPageWidth: number,
  naturalPageHeight: number,
  padding = 40
): number {
  if (containerWidth <= 0 || containerHeight <= 0 || naturalPageWidth <= 0 || naturalPageHeight <= 0) {
    return 1;
  }
  const availW = Math.max(160, containerWidth - padding);
  const availH = Math.max(160, containerHeight - padding);
  return clampZoom(Math.min(availW / naturalPageWidth, availH / naturalPageHeight));
}

export function normalizeRotation(deg: number): 0 | 90 | 180 | 270 {
  const mod = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

export interface RenderWindowResult {
  keepPages: number[]; // 1-indexed inclusive list of visible + padding pages
  evictPages: number[]; // previously cached pages to release (mirrors view->Release())
}

/**
 * Enforces the memory-budget rule: keep only visible pages plus `padding`
 * above and below (default 1), and evict everything outside that window.
 */
export function computeRenderWindow(
  visibleFirst: number,
  visibleLast: number,
  totalPages: number,
  cachedPages: number[],
  padding = 1
): RenderWindowResult {
  if (totalPages <= 0) {
    return { keepPages: [], evictPages: [...cachedPages] };
  }
  const safeFirst = clampPage(Math.min(visibleFirst, visibleLast), totalPages);
  const safeLast = clampPage(Math.max(visibleFirst, visibleLast), totalPages);
  const start = Math.max(1, safeFirst - Math.max(0, padding));
  const end = Math.min(totalPages, safeLast + Math.max(0, padding));

  const keepPages: number[] = [];
  const keepSet = new Set<number>();
  for (let p = start; p <= end; p++) {
    keepPages.push(p);
    keepSet.add(p);
  }

  const evictPages = cachedPages.filter((p) => !keepSet.has(p));
  return { keepPages, evictPages };
}

export function getPresetSettings(
  presetId: BlueLightPresetId,
  current: BlueLightSettings
): BlueLightSettings {
  const preset = BLUE_LIGHT_PRESETS.find((p) => p.id === presetId) ?? BLUE_LIGHT_PRESETS[0];
  return {
    ...current,
    enabled: presetId !== 'off',
    preset: presetId,
    warmth: preset.warmth,
    brightness: preset.brightness,
  };
}

export function computeFilterVisuals(settings: BlueLightSettings): {
  tintRgba: string;
  brightnessCss: string;
  isActive: boolean;
} {
  const active = settings.enabled && (settings.warmth > 0 || settings.brightness < 100);
  if (!active) {
    return {
      tintRgba: 'rgba(255, 166, 62, 0)',
      brightnessCss: `brightness(${settings.brightness / 100})`,
      isActive: false,
    };
  }
  // Smooth warm amber tint proportional to warmth (0..100 -> 0..0.34 alpha)
  const alpha = Math.round(((settings.warmth / 100) * 0.34) * 1000) / 1000;
  return {
    tintRgba: `rgba(255, 152, 46, ${alpha})`,
    brightnessCss: `brightness(${Math.max(0.4, Math.min(1, settings.brightness / 100))})`,
    isActive: true,
  };
}

export function getLastPageStorageKey(docId: string): string {
  return `evince_last_page:${docId}`;
}

export function parseSavedPage(raw: string | null, totalPages: number): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return clampPage(parsed, totalPages);
}

export function formatWarmthLabel(warmth: number): string {
  if (warmth <= 0) return 'Off';
  const kelvin = Math.round(6500 - (warmth / 100) * 3700);
  return `${warmth}% · ${kelvin}K`;
}

export function estimateTextureMemoryMb(
  renderedPages: number,
  pageWidthPx: number,
  pageHeightPx: number
): number {
  // RGBA 4 bytes per pixel mirrors DXGI_FORMAT_R8G8B8A8_UNORM
  const bytes = Math.max(0, renderedPages) * Math.max(0, pageWidthPx) * Math.max(0, pageHeightPx) * 4;
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

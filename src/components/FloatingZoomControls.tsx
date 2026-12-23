import { Minus, Plus, Scan } from 'lucide-react';

interface FloatingZoomControlsProps {
  zoom: number;
  fitToWidth: boolean;
  isSettlingZoom: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleFitToWidth: () => void;
}

export function FloatingZoomControls({
  zoom,
  fitToWidth,
  isSettlingZoom,
  onZoomIn,
  onZoomOut,
  onToggleFitToWidth,
}: FloatingZoomControlsProps) {
  return (
    <div className="fixed bottom-5 right-6 z-30 flex flex-col items-center gap-2.5">
      {isSettlingZoom && (
        <div
          aria-live="polite"
          className="mb-1 px-2.5 py-1 rounded-md theme-fab text-white text-[11.5px] font-medium tabular-nums shadow-md"
        >
          {Math.round(zoom * 100)}%
        </div>
      )}

      <button
        type="button"
        onClick={onToggleFitToWidth}
        title={fitToWidth ? 'Reset to 100% zoom' : 'Fit to width'}
        aria-label={fitToWidth ? 'Exit fit to width' : 'Fit page to width'}
        aria-pressed={fitToWidth}
        className={`w-10 h-10 rounded-full flex items-center justify-center text-white shadow-[0_6px_16px_rgba(0,0,0,0.28)] transition-all cursor-pointer theme-focus ${
          fitToWidth ? 'theme-accent-bg' : 'theme-fab'
        }`}
      >
        <Scan className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={onZoomIn}
        title="Zoom in (Ctrl +)"
        aria-label="Zoom in"
        className="w-10 h-10 rounded-full theme-fab text-white flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.28)] transition-transform active:scale-95 cursor-pointer theme-focus"
      >
        <Plus className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={onZoomOut}
        title="Zoom out (Ctrl -)"
        aria-label="Zoom out"
        className="w-10 h-10 rounded-full theme-fab text-white flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.28)] transition-transform active:scale-95 cursor-pointer theme-focus"
      >
        <Minus className="w-4 h-4" />
      </button>
    </div>
  );
}

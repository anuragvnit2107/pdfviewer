import { FilePlus2 } from 'lucide-react';
import { AnimatedPdfLogo } from './PdfBrandMark';

interface EmptyLandingStateProps {
  onOpenFile: () => void;
  onLoadSample: () => void;
}

export function EmptyLandingState({ onOpenFile, onLoadSample }: EmptyLandingStateProps) {
  return (
    <div className="flex-1 w-full h-full flex flex-col items-center justify-center px-6 py-10 select-none">
      <div className="flex flex-col items-center gap-6 -mt-6">
        {/* Exact animated hero PDF logo */}
        <AnimatedPdfLogo className="w-[min(60vw,230px)] h-auto" />

        {/* Primary accent action button */}
        <button
          type="button"
          onClick={onOpenFile}
          className="theme-accent-bg theme-focus px-5 py-2.5 rounded-lg text-white text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.14)] transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          <span>Open a PDF</span>
        </button>

        {/* Clean text-only dashed drop zone */}
        <button
          type="button"
          onClick={onOpenFile}
          aria-label="Drag PDF here or click to browse"
          className="px-7 py-5 rounded-2xl border-2 border-dashed flex items-center justify-center transition-all hover:scale-[1.02] cursor-pointer theme-focus"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
          }}
        >
          <span className="text-[13.5px] font-medium theme-brand-text whitespace-nowrap">
            Drag PDF here
          </span>
        </button>

        {/* Quiet sample preview shortcut */}
        <button
          type="button"
          onClick={onLoadSample}
          className="mt-1 text-[12px] text-[#78716C] dark:text-[#9CA3AF] hover:underline underline-offset-4 cursor-pointer"
        >
          Or preview sample book (Electrical Power Systems)
        </button>
      </div>
    </div>
  );
}

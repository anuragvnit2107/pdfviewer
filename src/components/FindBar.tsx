import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Copy, Search, X } from 'lucide-react';

interface FindBarProps {
  open: boolean;
  query: string;
  matchCase: boolean;
  activeIndex: number; // 0-based
  totalMatches: number;
  searching: boolean;
  onQueryChange: (q: string) => void;
  onToggleMatchCase: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCopyPageText: () => void;
  onClose: () => void;
}

export function FindBar({
  open,
  query,
  matchCase,
  activeIndex,
  totalMatches,
  searching,
  onQueryChange,
  onToggleMatchCase,
  onPrev,
  onNext,
  onCopyPageText,
  onClose,
}: FindBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;

  const hasQuery = query.length > 0;
  const countLabel = searching
    ? 'Searching…'
    : !hasQuery
      ? ''
      : totalMatches === 0
        ? '0 matches'
        : `${activeIndex + 1} of ${totalMatches}`;

  return (
    <div
      role="search"
      aria-label="Find in document"
      className="fixed top-[58px] right-4 z-40 max-w-[calc(100vw-2rem)] flex items-center gap-1.5 px-2.5 py-2 rounded-xl theme-surface border shadow-[0_14px_38px_rgba(0,0,0,0.16)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.52)]"
    >
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-[#71717A] dark:text-[#A1A1AA] absolute left-2.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) onPrev();
              else onNext();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder="Find words in PDF…"
          aria-label="Find words in PDF"
          className="w-[190px] sm:w-[220px] h-8 pl-8 pr-2 rounded-lg theme-surface-muted text-[12.5px] theme-brand-text placeholder:text-[#71717A] dark:placeholder:text-[#A1A1AA] theme-focus"
        />
      </div>

      {countLabel && (
        <span
          aria-live="polite"
          className={`px-1.5 text-[11.5px] tabular-nums whitespace-nowrap ${
            !searching && hasQuery && totalMatches === 0
              ? 'text-[#DC2626] dark:text-[#F87171] font-medium'
              : 'text-[#71717A] dark:text-[#A1A1AA]'
          }`}
        >
          {countLabel}
        </span>
      )}

      <button
        type="button"
        onClick={onToggleMatchCase}
        title="Match case"
        aria-label="Match case"
        aria-pressed={matchCase}
        className={`h-8 px-2 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer theme-focus ${
          matchCase
            ? 'theme-accent-soft theme-accent-text'
            : 'text-[#71717A] dark:text-[#A1A1AA] theme-hover'
        }`}
      >
        Aa
      </button>

      <div className="h-5 w-px theme-border border-l mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={onPrev}
        disabled={totalMatches === 0}
        title="Previous match (Shift+Enter)"
        aria-label="Previous match"
        className="w-7 h-7 rounded-lg flex items-center justify-center theme-brand-text theme-hover disabled:opacity-35 disabled:cursor-default cursor-pointer theme-focus"
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={totalMatches === 0}
        title="Next match (Enter)"
        aria-label="Next match"
        className="w-7 h-7 rounded-lg flex items-center justify-center theme-brand-text theme-hover disabled:opacity-35 disabled:cursor-default cursor-pointer theme-focus"
      >
        <ChevronDown className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={onCopyPageText}
        title="Copy current page text"
        aria-label="Copy current page text"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#71717A] dark:text-[#A1A1AA] hover:text-inherit theme-hover cursor-pointer theme-focus"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={onClose}
        title="Close find bar (Esc)"
        aria-label="Close find bar"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#71717A] dark:text-[#A1A1AA] hover:text-inherit theme-hover cursor-pointer theme-focus"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  BookOpen,
  ChevronDown,
  Code2,
  Eye,
  FilePlus2,
  FileText,
  Info,
  Maximize2,
  Moon,
  MoreVertical,
  PanelLeft,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Sun,
} from 'lucide-react';

export type FitMode = 'none' | 'page' | 'width';

interface TopToolbarProps {
  hasDocument: boolean;
  docName: string;
  currentPage: number;
  totalPages: number;
  zoom: number;
  fitMode: FitMode;
  continuousScroll: boolean;
  dualPage: boolean;
  sidebarOpen: boolean;
  darkMode: boolean;
  filterOpen: boolean;
  filterActive: boolean;
  onToggleSidebar: () => void;
  onToggleSearch: () => void;
  onOpenFile: () => void;
  onLoadSample: () => void;
  onCloseDocument: () => void;
  onJumpToPage: (page: number) => void;
  onToggleDarkMode: () => void;
  onToggleFilter: () => void;
  onRotate: (delta: -90 | 90) => void;
  onSetFitMode: (mode: FitMode) => void;
  onToggleContinuous: () => void;
  onToggleDualPage: () => void;
  onTogglePresentation: () => void;
  onOpenSettings: () => void;
  onOpenCppSource: () => void;
  onShowProperties: () => void;
  onResetSavedPage: () => void;
}

export function TopToolbar({
  hasDocument,
  docName,
  currentPage,
  totalPages,
  zoom,
  fitMode,
  continuousScroll,
  dualPage,
  sidebarOpen,
  darkMode,
  filterOpen,
  filterActive,
  onToggleSidebar,
  onToggleSearch,
  onOpenFile,
  onLoadSample,
  onCloseDocument,
  onJumpToPage,
  onToggleDarkMode,
  onToggleFilter,
  onRotate,
  onSetFitMode,
  onToggleContinuous,
  onToggleDualPage,
  onTogglePresentation,
  onOpenSettings,
  onOpenCppSource,
  onShowProperties,
  onResetSavedPage,
}: TopToolbarProps) {
  const [pageDraft, setPageDraft] = useState(String(currentPage));
  const [docMenuOpen, setDocMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const pageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (document.activeElement !== pageInputRef.current) {
      setPageDraft(String(currentPage));
    }
  }, [currentPage]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const el = e.target as HTMLElement;
      if (!el.closest('[data-menu-zone]')) {
        setDocMenuOpen(false);
        setMoreMenuOpen(false);
      }
    }
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && hasDocument) {
        e.preventDefault();
        pageInputRef.current?.focus();
        pageInputRef.current?.select();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [hasDocument]);

  function commitPage() {
    if (!hasDocument) return;
    const parsed = Number.parseInt(pageDraft, 10);
    if (Number.isFinite(parsed)) {
      onJumpToPage(parsed);
    } else {
      setPageDraft(String(currentPage));
    }
  }

  return (
    <header className="relative z-40 shrink-0 select-none">
      <div className="h-[50px] px-3 flex items-center justify-between gap-3 theme-header-bg border-b">
        {/* Left toolbar icons matching Images 1, 2 & 5 */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            title="Toggle sidebar"
            aria-label="Toggle sidebar"
            aria-pressed={sidebarOpen && hasDocument}
            disabled={!hasDocument}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default ${
              sidebarOpen && hasDocument
                ? 'theme-accent-soft theme-accent-text'
                : 'theme-brand-text opacity-80 hover:opacity-100 theme-hover'
            }`}
          >
            <PanelLeft className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={onOpenFile}
            title="Open a PDF (Ctrl+O)"
            aria-label="Open PDF file"
            className="w-8 h-8 rounded-lg flex items-center justify-center theme-brand-text opacity-80 hover:opacity-100 theme-hover transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={onToggleSearch}
            title="Search document"
            aria-label="Search document"
            disabled={!hasDocument}
            className="w-8 h-8 rounded-lg flex items-center justify-center theme-brand-text opacity-80 hover:opacity-100 theme-hover transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <Search className="w-[17px] h-[17px]" />
          </button>
        </div>

        {/* Center title / document dropdown */}
        <div className="relative min-w-0" data-menu-zone>
          <button
            type="button"
            onClick={() => {
              setDocMenuOpen((v) => !v);
              setMoreMenuOpen(false);
            }}
            aria-label="Document options"
            aria-expanded={docMenuOpen}
            className="max-w-[340px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-[13.5px] font-semibold theme-brand-text theme-hover transition-colors cursor-pointer"
          >
            <span className="truncate">{hasDocument ? docName : 'PDF VIEWER'}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
          </button>

          {docMenuOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 top-10 w-60 rounded-xl theme-surface border shadow-[0_14px_38px_rgba(0,0,0,0.16)] py-1.5 text-[13px] z-50">
              <button
                type="button"
                onClick={() => {
                  setDocMenuOpen(false);
                  onOpenFile();
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left theme-brand-text theme-hover cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 theme-accent-text" />
                <span>Open a PDF…</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDocMenuOpen(false);
                  onLoadSample();
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left theme-brand-text theme-hover cursor-pointer"
              >
                <FileText className="w-4 h-4 opacity-65" />
                <span>Open sample book</span>
              </button>
              {hasDocument && (
                <>
                  <div className="my-1 border-t theme-border" />
                  <button
                    type="button"
                    onClick={() => {
                      setDocMenuOpen(false);
                      onResetSavedPage();
                    }}
                    className="w-full px-3.5 py-2 text-left text-[#71717A] dark:text-[#A1A1AA] theme-hover cursor-pointer"
                  >
                    Reset saved last page
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDocMenuOpen(false);
                      onCloseDocument();
                    }}
                    className="w-full px-3.5 py-2 text-left text-[#71717A] dark:text-[#A1A1AA] theme-hover cursor-pointer"
                  >
                    Close document
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right controls: Page counter | Dark Mode | Blue Light Filter | Overflow | Settings */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 mr-1.5">
            <label htmlFor="page-jump-input" className="sr-only">
              Current page
            </label>
            <input
              ref={pageInputRef}
              id="page-jump-input"
              type="text"
              inputMode="numeric"
              disabled={!hasDocument}
              value={hasDocument ? pageDraft : '1'}
              onChange={(e) => setPageDraft(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={commitPage}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitPage();
                  pageInputRef.current?.blur();
                } else if (e.key === 'Escape') {
                  setPageDraft(String(currentPage));
                  pageInputRef.current?.blur();
                }
              }}
              className="w-[44px] h-[28px] rounded-md theme-surface-muted text-right px-2 text-[12.5px] font-medium theme-brand-text tabular-nums disabled:opacity-55 theme-focus"
            />
            <span className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA] tabular-nums whitespace-nowrap">
              of {hasDocument ? totalPages : '—'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={darkMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center theme-brand-text opacity-80 hover:opacity-100 theme-hover transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
          </button>

          <button
            type="button"
            data-blf-toggle
            onClick={onToggleFilter}
            title="Blue Light Filter (Ctrl+B)"
            aria-label="Blue Light Filter"
            aria-expanded={filterOpen}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              filterOpen || filterActive
                ? 'theme-accent-soft theme-accent-text'
                : 'theme-brand-text opacity-80 hover:opacity-100 theme-hover'
            }`}
          >
            <Eye className="w-[17px] h-[17px]" />
          </button>

          {/* Overflow menu matching Image 2 (image_d0879920.png) */}
          <div className="relative" data-menu-zone>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen((v) => !v);
                setDocMenuOpen(false);
              }}
              title="View options"
              aria-label="More options"
              aria-expanded={moreMenuOpen}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                moreMenuOpen
                  ? 'theme-surface-active theme-ring theme-brand-text'
                  : 'theme-brand-text opacity-80 hover:opacity-100 theme-hover'
              }`}
            >
              <MoreVertical className="w-[17px] h-[17px]" />
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 top-10 w-[232px] rounded-xl theme-surface border shadow-[0_14px_38px_rgba(0,0,0,0.18)] py-1.5 text-[13px] z-50">
                {/* Rotate row */}
                <div className="px-3.5 py-2 flex items-center justify-between theme-brand-text">
                  <span>Rotate</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!hasDocument}
                      onClick={() => onRotate(-90)}
                      aria-label="Rotate counterclockwise"
                      title="Rotate left 90°"
                      className="w-7 h-7 rounded-md flex items-center justify-center theme-hover disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!hasDocument}
                      onClick={() => onRotate(90)}
                      aria-label="Rotate clockwise"
                      title="Rotate right 90°"
                      className="w-7 h-7 rounded-md flex items-center justify-center theme-hover disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Zoom readout */}
                <div className="px-3.5 py-1.5 flex items-center justify-between theme-brand-text">
                  <span className="text-[#71717A] dark:text-[#A1A1AA]">Zoom</span>
                  <span className="tabular-nums font-medium">{Math.round(zoom * 100)}%</span>
                </div>

                <div className="my-1 border-t theme-border" />

                <button
                  type="button"
                  disabled={!hasDocument}
                  onClick={() => {
                    onSetFitMode('page');
                    setMoreMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-left theme-brand-text theme-hover disabled:opacity-45 cursor-pointer"
                >
                  <span>Fit Page</span>
                  {fitMode === 'page' && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!hasDocument}
                  onClick={() => {
                    onSetFitMode('width');
                    setMoreMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-left theme-brand-text theme-hover disabled:opacity-45 cursor-pointer"
                >
                  <span>Fit Width</span>
                  {fitMode === 'width' && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  )}
                </button>

                <div className="my-1 border-t theme-border" />

                <button
                  type="button"
                  onClick={onToggleContinuous}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-left theme-brand-text theme-hover cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <AlignJustify className="w-3.5 h-3.5 opacity-65" />
                    Continuous
                  </span>
                  <span
                    className={`text-[12px] font-semibold ${
                      continuousScroll ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {continuousScroll ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleDualPage}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-left theme-brand-text theme-hover cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 opacity-65" />
                    Dual Page
                  </span>
                  <span
                    className={`text-[12px] font-semibold ${
                      dualPage ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {dualPage ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onTogglePresentation();
                  }}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-left theme-brand-text theme-hover cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Maximize2 className="w-3.5 h-3.5 opacity-65" />
                    Presentation
                  </span>
                  <span className="text-[11.5px] font-code text-[#71717A] dark:text-[#A1A1AA]">
                    F5
                  </span>
                </button>

                <div className="my-1 border-t theme-border" />

                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenCppSource();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-2 text-left theme-brand-text theme-hover cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 theme-accent-text" />
                  <span>C++ Source &amp; ZIP</span>
                </button>

                <button
                  type="button"
                  disabled={!hasDocument}
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onShowProperties();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-2 text-left theme-brand-text theme-hover disabled:opacity-40 cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 opacity-65" />
                  <span>Properties</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings & Color Themes"
            aria-label="Open settings"
            className="w-8 h-8 rounded-lg flex items-center justify-center theme-brand-text opacity-80 hover:opacity-100 theme-hover transition-colors cursor-pointer"
          >
            <Settings className="w-[17px] h-[17px]" />
          </button>
        </div>
      </div>

      {/* 2px accent gradient strip beneath header (0px height on Classic) */}
      <div className="accent-line" aria-hidden="true" />
    </header>
  );
}

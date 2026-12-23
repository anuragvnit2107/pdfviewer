import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  AlignLeft,
  Bookmark,
  BookmarkCheck,
  Code2,
  Download,
  LayoutGrid,
  MessageSquare,
  Paperclip,
  Search,
  X,
} from 'lucide-react';
import { CPP_PROJECT_FILES } from '../data/cppProjectFiles';
import { SAMPLE_PAGES, type OutlineNode } from '../data/sampleBook';
import { SamplePageView } from './SamplePageView';

export type SidebarTab = 'thumbnails' | 'outline' | 'notes' | 'bookmarks' | 'attachments';

interface SidebarPanelProps {
  open: boolean;
  activeTab: SidebarTab;
  searchOpen: boolean;
  currentPage: number;
  totalPages: number;
  isSample: boolean;
  pdfDoc: PDFDocumentProxy | null;
  outline: OutlineNode[];
  bookmarks: number[];
  cachedPageCount: number;
  estimatedVramMb: number;
  bufferPadding: number;
  onSelectTab: (tab: SidebarTab) => void;
  onCloseSearch: () => void;
  onJumpToPage: (page: number) => void;
  onToggleBookmark: (page: number) => void;
  onOpenCppFile: (filePath: string) => void;
  onDownloadCppZip: () => void;
}

function PdfThumbnailCanvas({
  pdfDoc,
  pageNumber,
}: {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void } | null = null;

    async function draw() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const unscaled = page.getViewport({ scale: 1 });
        const scale = 152 / unscaled.width;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const task = page.render({ canvasContext: ctx, viewport, canvas });
        renderTask = task;
        await task.promise;
      } catch {
        // Cancelled thumbnail render
      }
    }

    draw();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, [pdfDoc, pageNumber]);

  return <canvas ref={canvasRef} className="w-full h-auto block bg-white" />;
}

export function SidebarPanel({
  open,
  activeTab,
  searchOpen,
  currentPage,
  totalPages,
  isSample,
  pdfDoc,
  outline,
  bookmarks,
  cachedPageCount,
  estimatedVramMb,
  bufferPadding,
  onSelectTab,
  onCloseSearch,
  onJumpToPage,
  onToggleBookmark,
  onOpenCppFile,
  onDownloadCppZip,
}: SidebarPanelProps) {
  const [query, setQuery] = useState('');
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (activeTab === 'thumbnails' && activeThumbRef.current) {
      activeThumbRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [currentPage, activeTab]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const filteredOutline = trimmed
    ? outline.filter((item) => item.title.toLowerCase().includes(trimmed))
    : outline;

  const filteredSampleMatches =
    isSample && trimmed
      ? SAMPLE_PAGES.filter((p) => {
          const haystack = [p.chapterLabel, p.heading, p.subheading, ...(p.paragraphs ?? [])]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(trimmed);
        })
      : [];

  const windowRadius = 18;
  const thumbStart = totalPages > 60 ? Math.max(1, currentPage - windowRadius) : 1;
  const thumbEnd = totalPages > 60 ? Math.min(totalPages, currentPage + windowRadius) : totalPages;
  const visibleThumbs: number[] = [];
  for (let p = thumbStart; p <= thumbEnd; p++) visibleThumbs.push(p);

  const tabs: { id: SidebarTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'thumbnails', label: 'Thumbnails', icon: LayoutGrid },
    { id: 'outline', label: 'Outline', icon: AlignLeft },
    { id: 'notes', label: 'Memory & Engine', icon: MessageSquare },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
    { id: 'attachments', label: 'C++ Source Files', icon: Paperclip },
  ];

  return (
    <aside
      aria-label="Document sidebar"
      className="w-[244px] max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:z-30 max-sm:shadow-xl shrink-0 h-full flex flex-col theme-sidebar-bg border-r"
    >
      {searchOpen && (
        <div className="p-2.5 border-b theme-border theme-header-bg">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find chapter or topic…"
              aria-label="Search outline and pages"
              className="w-full h-8 pl-8 pr-7 rounded-lg theme-surface-muted text-[12.5px] theme-brand-text placeholder:text-[#71717A] theme-focus"
            />
            <button
              type="button"
              onClick={() => {
                setQuery('');
                onCloseSearch();
              }}
              aria-label="Close search"
              className="absolute right-2 text-[#71717A] hover:opacity-100 theme-brand-text cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto reader-scroll p-3">
        {searchOpen && trimmed ? (
          <div className="space-y-1.5">
            <p className="px-1 text-[11.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
              Search results
            </p>
            {filteredOutline.length === 0 && filteredSampleMatches.length === 0 && (
              <p className="px-1 py-4 text-[12.5px] text-[#71717A]">No matches found.</p>
            )}
            {filteredOutline.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onJumpToPage(item.page)}
                className="w-full px-2.5 py-2 rounded-lg text-left theme-hover transition-colors cursor-pointer"
              >
                <div className="text-[12.5px] font-medium theme-brand-text truncate">
                  {item.title}
                </div>
                <div className="text-[11px] theme-accent-text tabular-nums">Page {item.page}</div>
              </button>
            ))}
            {filteredSampleMatches
              .filter((p) => !filteredOutline.some((o) => o.page === p.pageNumber))
              .map((p) => (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => onJumpToPage(p.pageNumber)}
                  className="w-full px-2.5 py-2 rounded-lg text-left theme-hover transition-colors cursor-pointer"
                >
                  <div className="text-[12.5px] font-medium theme-brand-text truncate">
                    {p.heading ?? p.chapterLabel}
                  </div>
                  <div className="text-[11px] theme-accent-text tabular-nums">
                    Page {p.pageNumber}
                  </div>
                </button>
              ))}
          </div>
        ) : activeTab === 'thumbnails' ? (
          <div className="flex flex-col gap-3.5 items-center">
            {thumbStart > 1 && (
              <button
                type="button"
                onClick={() => onJumpToPage(1)}
                className="text-[11.5px] text-[#71717A] hover:underline tabular-nums cursor-pointer"
              >
                Jump to page 1 (showing {thumbStart}–{thumbEnd})
              </button>
            )}

            {visibleThumbs.map((pageNum) => {
              const isActive = pageNum === currentPage;
              const samplePage = isSample ? SAMPLE_PAGES[pageNum - 1] : null;
              return (
                <button
                  key={pageNum}
                  ref={isActive ? activeThumbRef : null}
                  type="button"
                  onClick={() => onJumpToPage(pageNum)}
                  aria-label={`Go to page ${pageNum}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full p-2.5 rounded-2xl flex flex-col items-center gap-2 transition-colors cursor-pointer theme-focus ${
                    isActive ? 'theme-accent-soft' : 'theme-hover'
                  }`}
                >
                  <div
                    className={`w-[146px] aspect-[3/4] rounded-[3px] overflow-hidden bg-white transition-shadow ${
                      isActive
                        ? 'theme-ring shadow-[0_3px_12px_rgba(0,0,0,0.16)]'
                        : 'shadow-[0_2px_8px_rgba(0,0,0,0.10)]'
                    }`}
                  >
                    {samplePage ? (
                      <SamplePageView page={samplePage} compact />
                    ) : pdfDoc ? (
                      <PdfThumbnailCanvas pdfDoc={pdfDoc} pageNumber={pageNum} />
                    ) : null}
                  </div>
                  <span
                    className={`text-[12px] font-semibold tabular-nums ${
                      isActive ? 'theme-accent-text' : 'text-[#71717A] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {pageNum}
                  </span>
                </button>
              );
            })}

            {thumbEnd < totalPages && (
              <button
                type="button"
                onClick={() => onJumpToPage(totalPages)}
                className="text-[11.5px] text-[#71717A] hover:underline tabular-nums cursor-pointer"
              >
                Jump to page {totalPages}
              </button>
            )}
          </div>
        ) : activeTab === 'outline' ? (
          <div className="space-y-0.5">
            <h2 className="px-2 pb-2 text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
              Table of contents
            </h2>
            {outline.length === 0 ? (
              <p className="px-2 py-3 text-[12.5px] text-[#71717A]">
                This PDF has no embedded outline bookmarks.
              </p>
            ) : (
              outline.map((item) => {
                const active = item.page === currentPage;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onJumpToPage(item.page)}
                    style={{ paddingLeft: `${10 + item.depth * 14}px` }}
                    className={`w-full pr-2.5 py-2 rounded-lg flex items-baseline justify-between gap-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                      active
                        ? 'theme-accent-soft theme-accent-text font-semibold'
                        : 'theme-brand-text opacity-85 hover:opacity-100 theme-hover'
                    }`}
                  >
                    <span className="truncate">{item.title}</span>
                    <span className="text-[11px] tabular-nums opacity-70 shrink-0">{item.page}</span>
                  </button>
                );
              })
            )}
          </div>
        ) : activeTab === 'notes' ? (
          <div className="space-y-4 px-1">
            <div>
              <h2 className="text-[12.5px] font-semibold theme-brand-text">Memory budget rules</h2>
              <p className="mt-1 text-[12px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                Matches the 150 MB target for your C++17 + MuPDF + DirectX 11 build.
              </p>
            </div>

            <div className="border-t theme-border pt-3 space-y-2.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">MuPDF store cap</span>
                <span className="font-code font-medium tabular-nums">32 MB</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Rendered pages</span>
                <span className="font-code font-medium tabular-nums">
                  {cachedPageCount} / {totalPages}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Est. page textures</span>
                <span className="font-code font-medium tabular-nums">
                  {estimatedVramMb.toFixed(1)} MB
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Eviction rule</span>
                <span className="font-medium tabular-nums">Visible ± {bufferPadding}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Zoom re-render</span>
                <span className="font-medium">160 ms debounce</span>
              </div>
            </div>

            <div className="border-t theme-border pt-3">
              <p className="text-[12px] font-semibold theme-brand-text mb-1">
                Why call view-&gt;Release()?
              </p>
              <p className="text-[12px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                DirectX 11 shader resource views are COM objects backed by GPU texture memory. Calling{' '}
                <code className="font-code text-[11px] theme-accent-text">Release()</code> frees the
                old page texture so VRAM and working set never leak past 150 MB.
              </p>
            </div>
          </div>
        ) : activeTab === 'bookmarks' ? (
          <div className="space-y-3 px-1">
            <button
              type="button"
              onClick={() => onToggleBookmark(currentPage)}
              className="w-full px-3 py-2 rounded-xl theme-accent-soft theme-accent-text text-[12.5px] font-semibold flex items-center justify-center gap-2 hover:brightness-95 transition cursor-pointer"
            >
              {bookmarks.includes(currentPage) ? (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  Remove bookmark (p. {currentPage})
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  Bookmark page {currentPage}
                </>
              )}
            </button>

            {bookmarks.length === 0 ? (
              <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] px-1 pt-2">
                No bookmarks saved yet for this PDF.
              </p>
            ) : (
              <div className="space-y-1">
                {[...bookmarks]
                  .sort((a, b) => a - b)
                  .map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onJumpToPage(p)}
                      className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-[12.5px] transition-colors cursor-pointer ${
                        p === currentPage ? 'theme-surface-active font-semibold' : 'theme-hover'
                      }`}
                    >
                      <span className="tabular-nums">Page {p}</span>
                      <Bookmark
                        className="w-3.5 h-3.5 theme-accent-text"
                        fill="var(--accent)"
                      />
                    </button>
                  ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 px-0.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[12px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                C++17 / ImGui files
              </h2>
              <button
                type="button"
                onClick={onDownloadCppZip}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold theme-accent-text hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                ZIP
              </button>
            </div>

            <div className="space-y-1">
              {CPP_PROJECT_FILES.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onOpenCppFile(file.path)}
                  className="w-full px-2.5 py-2 rounded-lg text-left theme-hover transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[12.5px] font-code font-medium theme-brand-text">
                    <Code2 className="w-3.5 h-3.5 theme-accent-text shrink-0" />
                    <span className="truncate">{file.label}</span>
                  </div>
                  <p className="mt-0.5 pl-5.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA] line-clamp-1">
                    {file.summary}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom icon tab bar */}
      <nav
        aria-label="Sidebar views"
        className="h-[46px] shrink-0 px-2 flex items-center justify-between border-t theme-border theme-header-bg"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              title={tab.label}
              aria-label={tab.label}
              aria-pressed={isActive}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer theme-focus ${
                isActive
                  ? 'theme-accent-soft theme-accent-text'
                  : 'text-[#71717A] dark:text-[#A1A1AA] theme-hover'
              }`}
            >
              <Icon className="w-[17px] h-[17px]" />
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

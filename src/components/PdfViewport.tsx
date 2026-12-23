import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FileUp } from 'lucide-react';
import { SAMPLE_PAGES } from '../data/sampleBook';
import { computeRenderWindow, estimateTextureMemoryMb } from '../utils/readerLogic';
import { SamplePageView } from './SamplePageView';

interface PdfViewportProps {
  isSample: boolean;
  pdfDoc: PDFDocumentProxy | null;
  pageCount: number;
  basePageWidth: number;
  basePageHeight: number;
  zoom: number;
  committedZoom: number;
  rotation: 0 | 90 | 180 | 270;
  dprMultiplier: number;
  bufferPadding: number;
  continuousScroll: boolean;
  dualPage: boolean;
  invertColors: boolean;
  currentPage: number;
  scrollRequest: { page: number; seq: number } | null;
  searchQuery: string;
  searchMatchCase: boolean;
  activeMatchPage: number | null;
  activeMatchIndexOnPage: number | null;
  activeMatchSeq: number;
  onVisiblePageChange: (page: number) => void;
  onViewportSizeChange: (width: number, height: number) => void;
  onZoomWheel: (direction: 'in' | 'out') => void;
  onFileDropped: (file: File) => void;
  onCacheStatsChange: (cachedPages: number, estimatedMb: number) => void;
}

function applyDomSearchHighlights(
  container: HTMLElement,
  query: string,
  matchCase: boolean,
  activeIndexOnPage: number | null
) {
  // First unwrap any existing highlight marks cleanly
  const existing = container.querySelectorAll('mark.pdf-find-match');
  existing.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark);
    parent.normalize();
  });

  if (!query) return;

  const needle = matchCase ? query : query.toLowerCase();
  const spans = Array.from(container.querySelectorAll('span'));
  let matchCounter = 0;

  for (const span of spans) {
    const raw = span.textContent ?? '';
    if (!raw) continue;
    const hay = matchCase ? raw : raw.toLowerCase();
    if (!hay.includes(needle)) continue;

    const frag = document.createDocumentFragment();
    let cursor = 0;
    while (cursor <= hay.length - needle.length) {
      const idx = hay.indexOf(needle, cursor);
      if (idx === -1) break;
      if (idx > cursor) {
        frag.appendChild(document.createTextNode(raw.slice(cursor, idx)));
      }
      const mark = document.createElement('mark');
      mark.className = 'pdf-find-match';
      if (activeIndexOnPage !== null && matchCounter === activeIndexOnPage) {
        mark.classList.add('is-active');
        mark.dataset.activeMatch = 'true';
      }
      mark.textContent = raw.slice(idx, idx + needle.length);
      frag.appendChild(mark);
      matchCounter += 1;
      cursor = idx + Math.max(1, needle.length);
    }
    if (cursor < raw.length) {
      frag.appendChild(document.createTextNode(raw.slice(cursor)));
    }
    span.textContent = '';
    span.appendChild(frag);
  }
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  displayWidth: number;
  displayHeight: number;
  displayZoom: number;
  renderZoom: number;
  rotation: 0 | 90 | 180 | 270;
  dprMultiplier: number;
  shouldRender: boolean;
  invertColors: boolean;
  searchQuery: string;
  searchMatchCase: boolean;
  activeMatchIndexOnPage: number | null;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  displayWidth,
  displayHeight,
  displayZoom,
  renderZoom,
  rotation,
  dprMultiplier,
  shouldRender,
  invertColors,
  searchQuery,
  searchMatchCase,
  activeMatchIndexOnPage,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [textLayerReadySeq, setTextLayerReadySeq] = useState(0);

  // Rasterize PDF pixels onto <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!shouldRender) {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      return;
    }

    let cancelled = false;
    let renderTask: { cancel: () => void } | null = null;

    async function renderPage() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: renderZoom * dprMultiplier, rotation });
        const target = canvasRef.current;
        if (!target) return;
        target.width = Math.round(viewport.width);
        target.height = Math.round(viewport.height);
        const ctx = target.getContext('2d');
        if (!ctx) return;
        const task = page.render({ canvasContext: ctx, viewport, canvas: target });
        renderTask = task;
        await task.promise;
      } catch {
        // Ignore cancellations during rapid scrolling or zoom debounce
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, renderZoom, rotation, dprMultiplier, shouldRender]);

  // Render synchronized transparent selectable text layer for drag-select & copy
  useEffect(() => {
    const layer = textLayerRef.current;
    if (!shouldRender || !layer) {
      if (layer) layer.replaceChildren();
      return;
    }

    let cancelled = false;
    let textLayerInstance: { cancel: () => void } | null = null;

    async function buildTextLayer() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: displayZoom, rotation });
        const textContent = await page.getTextContent();
        if (cancelled || !textLayerRef.current) return;

        const target = textLayerRef.current;
        target.replaceChildren();
        target.style.setProperty('--total-scale-factor', String(displayZoom));

        const instance = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: target,
          viewport,
        });
        textLayerInstance = instance;
        await instance.render();
        if (!cancelled) {
          setTextLayerReadySeq((s) => s + 1);
        }
      } catch {
        // Ignore cancellation during zoom/scroll
      }
    }

    buildTextLayer();
    return () => {
      cancelled = true;
      textLayerInstance?.cancel();
    };
  }, [pdfDoc, pageNumber, displayZoom, rotation, shouldRender]);

  // Apply search match highlights safely inside the text layer
  useEffect(() => {
    const layer = textLayerRef.current;
    if (!layer || !shouldRender) return;
    applyDomSearchHighlights(layer, searchQuery, searchMatchCase, activeMatchIndexOnPage);
  }, [searchQuery, searchMatchCase, activeMatchIndexOnPage, textLayerReadySeq, shouldRender]);

  return (
    <div
      style={{ width: displayWidth, height: displayHeight }}
      className={`relative bg-white shadow-[0_6px_26px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.5)] overflow-hidden ${
        invertColors ? 'invert hue-rotate-180' : ''
      }`}
    >
      {shouldRender ? (
        <>
          <canvas
            ref={canvasRef}
            className="w-full h-full block"
            data-testid={`pdf-page-canvas-${pageNumber}`}
          />
          <div
            ref={textLayerRef}
            className="textLayer"
            aria-label={`Selectable text for page ${pageNumber}`}
            data-testid={`pdf-text-layer-${pageNumber}`}
          />
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs text-[#94A3B8] tabular-nums select-none">
          Page {pageNumber}
        </div>
      )}
    </div>
  );
}

const PAGE_GAP = 22;

export function PdfViewport({
  isSample,
  pdfDoc,
  pageCount,
  basePageWidth,
  basePageHeight,
  zoom,
  committedZoom,
  rotation,
  dprMultiplier,
  bufferPadding,
  continuousScroll,
  dualPage,
  invertColors,
  currentPage,
  scrollRequest,
  searchQuery,
  searchMatchCase,
  activeMatchPage,
  activeMatchIndexOnPage,
  activeMatchSeq,
  onVisiblePageChange,
  onViewportSizeChange,
  onZoomWheel,
  onFileDropped,
  onCacheStatsChange,
}: PdfViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const cachedPagesRef = useRef<number[]>([]);

  const [visibleRange, setVisibleRange] = useState<[number, number]>([1, 1]);
  const [draggingOver, setDraggingOver] = useState(false);

  const isRotatedQuarter = rotation === 90 || rotation === 270;
  const effectiveW = isRotatedQuarter ? basePageHeight : basePageWidth;
  const effectiveH = isRotatedQuarter ? basePageWidth : basePageHeight;

  const pageWidth = Math.round(effectiveW * zoom);
  const pageHeight = Math.round(effectiveH * zoom);

  const renderWindow = useMemo(() => {
    if (!continuousScroll) {
      const targetEnd = dualPage ? Math.min(pageCount, currentPage + 1) : currentPage;
      const result = computeRenderWindow(
        currentPage,
        targetEnd,
        pageCount,
        cachedPagesRef.current,
        bufferPadding
      );
      cachedPagesRef.current = result.keepPages;
      return new Set(result.keepPages);
    }

    const result = computeRenderWindow(
      visibleRange[0],
      visibleRange[1],
      pageCount,
      cachedPagesRef.current,
      bufferPadding
    );
    cachedPagesRef.current = result.keepPages;
    return new Set(result.keepPages);
  }, [continuousScroll, dualPage, currentPage, visibleRange, pageCount, bufferPadding]);

  useEffect(() => {
    const renderedCount = renderWindow.size;
    const estMb = estimateTextureMemoryMb(
      renderedCount,
      Math.round(effectiveW * committedZoom),
      Math.round(effectiveH * committedZoom)
    );
    onCacheStatsChange(renderedCount, estMb);
  }, [renderWindow, effectiveW, effectiveH, committedZoom, onCacheStatsChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const report = () => onViewportSizeChange(el.clientWidth, el.clientHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onViewportSizeChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    function handleWheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        onZoomWheel(e.deltaY < 0 ? 'in' : 'out');
      }
    }
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onZoomWheel]);

  const updateVisibleRange = useCallback(() => {
    if (!continuousScroll) return;
    const el = containerRef.current;
    if (!el || pageCount <= 0) return;

    const top = el.scrollTop;
    const bottom = top + el.clientHeight;
    const stride = pageHeight + PAGE_GAP;

    const firstRow = Math.floor(top / stride);
    const lastRow = Math.floor(bottom / stride);

    const pagesPerRow = dualPage ? 2 : 1;
    const first = Math.max(1, firstRow * pagesPerRow + 1);
    const last = Math.min(pageCount, Math.max(first, (lastRow + 1) * pagesPerRow));

    setVisibleRange((prev) => (prev[0] === first && prev[1] === last ? prev : [first, last]));

    const anchor = top + Math.min(el.clientHeight * 0.35, 220);
    const currentRow = Math.max(0, Math.floor(anchor / stride));
    const current = Math.max(1, Math.min(pageCount, currentRow * pagesPerRow + 1));
    onVisiblePageChange(current);
  }, [continuousScroll, dualPage, pageCount, pageHeight, onVisiblePageChange]);

  useEffect(() => {
    updateVisibleRange();
  }, [updateVisibleRange]);

  useEffect(() => {
    if (!scrollRequest || !continuousScroll) return;
    const target = pageRefs.current.get(scrollRequest.page);
    if (target) {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    setVisibleRange([scrollRequest.page, scrollRequest.page]);
  }, [scrollRequest, continuousScroll]);

  // Smoothly scroll the exact active match highlight into view once rendered
  useEffect(() => {
    if (!activeMatchPage || activeMatchSeq === 0) return;
    const timer = window.setTimeout(() => {
      const pageEl = pageRefs.current.get(activeMatchPage);
      const mark = pageEl?.querySelector('[data-active-match="true"]');
      if (mark) {
        mark.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [activeMatchPage, activeMatchIndexOnPage, activeMatchSeq]);

  const pagesToDisplay = useMemo(() => {
    if (continuousScroll) {
      return Array.from({ length: pageCount }, (_, i) => i + 1);
    }
    if (dualPage) {
      const start = currentPage % 2 === 0 && currentPage > 1 ? currentPage - 1 : currentPage;
      const list = [start];
      if (start + 1 <= pageCount) list.push(start + 1);
      return list;
    }
    return [currentPage];
  }, [continuousScroll, dualPage, currentPage, pageCount]);

  // Group into rows for clean Dual Page spread layout
  const rows = useMemo(() => {
    if (!dualPage) return pagesToDisplay.map((p) => [p]);
    const grouped: number[][] = [];
    for (let i = 0; i < pagesToDisplay.length; i += 2) {
      grouped.push(pagesToDisplay.slice(i, i + 2));
    }
    return grouped;
  }, [pagesToDisplay, dualPage]);

  return (
    <main
      ref={containerRef}
      onScroll={updateVisibleRange}
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onFileDropped(file);
      }}
      aria-label="PDF reading canvas"
      className="relative flex-1 min-w-0 h-full overflow-auto reader-scroll theme-app-bg"
    >
      {draggingOver && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
          <div
            className="px-10 py-8 rounded-2xl theme-surface border-2 border-dashed shadow-2xl flex flex-col items-center gap-3"
            style={{ borderColor: 'var(--accent)' }}
          >
            <FileUp className="w-10 h-10 theme-accent-text" />
            <p className="text-[16px] font-semibold theme-brand-text">Drop PDF to open locally</p>
            <p className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Rendered privately with automatic off-screen page unloading
            </p>
          </div>
        </div>
      )}

      <div
        className="flex flex-col items-center px-6 py-5 min-w-fit"
        style={{ gap: `${PAGE_GAP}px` }}
      >
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="flex items-start justify-center gap-5">
            {row.map((pageNum) => {
              const samplePage = isSample ? SAMPLE_PAGES[pageNum - 1] : null;
              const isRendered = renderWindow.has(pageNum);
              const pageActiveMatch =
                activeMatchPage === pageNum ? activeMatchIndexOnPage : null;

              return (
                <div
                  key={pageNum}
                  data-page-number={pageNum}
                  ref={(node) => {
                    if (node) pageRefs.current.set(pageNum, node);
                    else pageRefs.current.delete(pageNum);
                  }}
                  className="scroll-mt-4"
                >
                  {samplePage ? (
                    <div
                      style={{ width: pageWidth, height: pageHeight }}
                      className={`bg-white shadow-[0_6px_26px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.5)] overflow-hidden relative ${
                        invertColors ? 'invert hue-rotate-180' : ''
                      }`}
                    >
                      {isRendered ? (
                        <div
                          className="absolute top-1/2 left-1/2"
                          style={{
                            width: basePageWidth,
                            height: basePageHeight,
                            transform: `translate(-50%, -50%) scale(${zoom}) rotate(${rotation}deg)`,
                            transformOrigin: 'center center',
                          }}
                        >
                          <SamplePageView
                            page={samplePage}
                            searchQuery={searchQuery}
                            matchCase={searchMatchCase}
                            activeMatchIndexOnPage={pageActiveMatch}
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#94A3B8] tabular-nums select-none">
                          Page {pageNum}
                        </div>
                      )}
                    </div>
                  ) : pdfDoc ? (
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={pageNum}
                      displayWidth={pageWidth}
                      displayHeight={pageHeight}
                      displayZoom={zoom}
                      renderZoom={committedZoom}
                      rotation={rotation}
                      dprMultiplier={dprMultiplier}
                      shouldRender={isRendered}
                      invertColors={invertColors}
                      searchQuery={searchQuery}
                      searchMatchCase={searchMatchCase}
                      activeMatchIndexOnPage={pageActiveMatch}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </main>
  );
}

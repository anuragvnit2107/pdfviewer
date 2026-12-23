import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { FileUp, X } from 'lucide-react';

import { BlueLightPopover } from './components/BlueLightPopover';
import { CppSourceModal } from './components/CppSourceModal';
import { EmptyLandingState } from './components/EmptyLandingState';
import { FindBar } from './components/FindBar';
import { FloatingZoomControls } from './components/FloatingZoomControls';
import { PdfViewport } from './components/PdfViewport';
import { getSamplePageSearchText } from './components/SamplePageView';
import { SettingsModal } from './components/SettingsModal';
import { SidebarPanel, type SidebarTab } from './components/SidebarPanel';
import { TopToolbar, type FitMode } from './components/TopToolbar';
import { CPP_PROJECT_FILES } from './data/cppProjectFiles';
import {
  SAMPLE_DOC_ID,
  SAMPLE_DOC_NAME,
  SAMPLE_OUTLINE,
  SAMPLE_PAGES,
  type OutlineNode,
} from './data/sampleBook';
import {
  getMemoryProfileConfig,
  isValidTheme,
  type MemoryProfile,
  type ThemeId,
} from './data/themes';
import {
  DEFAULT_BLUE_LIGHT,
  clampPage,
  computeFilterVisuals,
  computeFitToPageZoom,
  computeFitToWidthZoom,
  getLastPageStorageKey,
  normalizeRotation,
  parseSavedPage,
  stepZoom,
  type BlueLightSettings,
} from './utils/readerLogic';
import {
  findMatchesInText,
  stepMatchIndex,
  type TextMatch,
} from './utils/searchLogic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const THEME_KEY = 'evince_theme';
const DARK_KEY = 'evince_dark_mode';
const FILTER_KEY = 'evince_blue_light_filter';
const MEMORY_KEY = 'evince_memory_profile';

function getBookmarksKey(docId: string): string {
  return `evince_bookmarks:${docId}`;
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const zoomTimerRef = useRef<number | null>(null);
  const viewportSizeRef = useRef<{ width: number; height: number }>({ width: 960, height: 760 });
  const activeTaskRef = useRef<PDFDocumentLoadingTask | null>(null);

  // Start on the clean empty landing screen (matching Image 1)
  const [hasDocument, setHasDocument] = useState(false);
  const [docId, setDocId] = useState('');
  const [docName, setDocName] = useState('PDF VIEWER');
  const [docFileSize, setDocFileSize] = useState<number | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [basePageSize, setBasePageSize] = useState({ width: 612, height: 792 });
  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [draggingHome, setDraggingHome] = useState(false);

  // Navigation, Zoom, Rotation & Reading preferences
  const [currentPage, setCurrentPage] = useState(1);
  const [scrollRequest, setScrollRequest] = useState<{ page: number; seq: number } | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [committedZoom, setCommittedZoom] = useState(1.0);
  const [fitMode, setFitMode] = useState<FitMode>('none');
  const [isSettlingZoom, setIsSettlingZoom] = useState(false);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [continuousScroll, setContinuousScroll] = useState(true);
  const [dualPage, setDualPage] = useState(false);
  const [invertColors, setInvertColors] = useState(false);

  // UI chrome state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('thumbnails');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [cppModalOpen, setCppModalOpen] = useState(false);
  const [cppSelectedPath, setCppSelectedPath] = useState(CPP_PROJECT_FILES[0].path);

  // Full-document Find Words state + lightweight string-only page text cache
  const pageTextCacheRef = useRef<Map<number, string>>(new Map());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchCase, setSearchMatchCase] = useState(false);
  const [searchMatches, setSearchMatches] = useState<TextMatch[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(-1);
  const [activeMatchSeq, setActiveMatchSeq] = useState(0);
  const [isSearching, setIsSearching] = useState(false);

  // Live cache metrics
  const [cachedPageCount, setCachedPageCount] = useState(0);
  const [estimatedVramMb, setEstimatedVramMb] = useState(0);

  // 4-Theme system persisted in localStorage (defaults to Ember matching Image 1)
  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (isValidTheme(saved)) return saved;
    } catch {
      // ignore
    }
    return 'ember';
  });

  // Dark mode persisted in localStorage
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Memory & performance profile
  const [memoryProfile, setMemoryProfile] = useState<MemoryProfile>(() => {
    try {
      const saved = localStorage.getItem(MEMORY_KEY);
      if (saved === 'ultra-low' || saved === 'balanced' || saved === 'sharp') return saved;
    } catch {
      // ignore
    }
    return 'balanced';
  });

  // Persistent Blue Light Filter settings
  const [filterSettings, setFilterSettings] = useState<BlueLightSettings>(() => {
    try {
      const raw = localStorage.getItem(FILTER_KEY);
      if (raw) return { ...DEFAULT_BLUE_LIGHT, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_BLUE_LIGHT;
  });

  const [bookmarks, setBookmarks] = useState<number[]>([]);

  const memoryConfig = getMemoryProfileConfig(memoryProfile);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Sync data-theme & .dark on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(DARK_KEY, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(MEMORY_KEY, memoryProfile);
    } catch {
      // ignore
    }
  }, [memoryProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(filterSettings));
    } catch {
      // ignore
    }
  }, [filterSettings]);

  // Load saved bookmarks whenever document changes
  useEffect(() => {
    if (!docId) {
      setBookmarks([]);
      return;
    }
    try {
      const raw = localStorage.getItem(getBookmarksKey(docId));
      setBookmarks(raw ? JSON.parse(raw) : []);
    } catch {
      setBookmarks([]);
    }
  }, [docId]);

  // Save last page read automatically for open documents
  useEffect(() => {
    if (!hasDocument || !docId) return;
    try {
      localStorage.setItem(getLastPageStorageKey(docId), String(currentPage));
    } catch {
      // ignore
    }
  }, [hasDocument, docId, currentPage]);

  // Clean up pdfjs loading task on unmount
  useEffect(() => {
    return () => {
      activeTaskRef.current?.destroy();
    };
  }, []);

  // Debounce committedZoom so sharp re-rasterization waits 160 ms after zoom stops
  const requestZoom = useCallback((nextZoom: number) => {
    setZoom(nextZoom);
    setIsSettlingZoom(true);
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    zoomTimerRef.current = window.setTimeout(() => {
      setCommittedZoom(nextZoom);
      setIsSettlingZoom(false);
    }, 160);
  }, []);

  const applyFitMode = useCallback(
    (mode: FitMode, size = viewportSizeRef.current, rot = rotation) => {
      setFitMode(mode);
      const isQuarter = rot === 90 || rot === 270;
      const effW = isQuarter ? basePageSize.height : basePageSize.width;
      const effH = isQuarter ? basePageSize.width : basePageSize.height;
      if (mode === 'width') {
        requestZoom(computeFitToWidthZoom(size.width, effW * (dualPage ? 2 : 1)));
      } else if (mode === 'page') {
        requestZoom(computeFitToPageZoom(size.width, size.height, effW * (dualPage ? 2 : 1), effH));
      } else {
        requestZoom(1.0);
      }
    },
    [basePageSize.width, basePageSize.height, dualPage, rotation, requestZoom]
  );

  const handleZoomIn = useCallback(() => {
    setFitMode('none');
    requestZoom(stepZoom(zoom, 'in'));
  }, [zoom, requestZoom]);

  const handleZoomOut = useCallback(() => {
    setFitMode('none');
    requestZoom(stepZoom(zoom, 'out'));
  }, [zoom, requestZoom]);

  const handleZoomWheel = useCallback((dir: 'in' | 'out') => {
    setFitMode('none');
    setZoom((prev) => {
      const next = stepZoom(prev, dir);
      setIsSettlingZoom(true);
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      zoomTimerRef.current = window.setTimeout(() => {
        setCommittedZoom(next);
        setIsSettlingZoom(false);
      }, 160);
      return next;
    });
  }, []);

  const handleToggleFitToWidth = useCallback(() => {
    applyFitMode(fitMode === 'width' ? 'none' : 'width');
  }, [fitMode, applyFitMode]);

  const handleViewportSizeChange = useCallback(
    (width: number, height: number) => {
      viewportSizeRef.current = { width, height };
      if (fitMode !== 'none') {
        applyFitMode(fitMode, { width, height });
      }
    },
    [fitMode, applyFitMode]
  );

  const handleRotate = useCallback(
    (delta: -90 | 90) => {
      setRotation((prev) => {
        const next = normalizeRotation(prev + delta);
        if (fitMode !== 'none') {
          applyFitMode(fitMode, viewportSizeRef.current, next);
        }
        return next;
      });
    },
    [fitMode, applyFitMode]
  );

  const jumpToPage = useCallback(
    (page: number) => {
      if (!hasDocument) return;
      const clamped = clampPage(page, totalPages);
      setCurrentPage(clamped);
      setScrollRequest({ page: clamped, seq: Date.now() });
    },
    [hasDocument, totalPages]
  );

  const handleToggleBookmark = useCallback(
    (page: number) => {
      if (!docId) return;
      setBookmarks((prev) => {
        const exists = prev.includes(page);
        const next = exists ? prev.filter((p) => p !== page) : [...prev, page];
        try {
          localStorage.setItem(getBookmarksKey(docId), JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [docId]
  );

  const closeDocument = useCallback(() => {
    activeTaskRef.current?.destroy();
    activeTaskRef.current = null;
    setPdfDoc(null);
    setHasDocument(false);
    setIsSample(false);
    setDocId('');
    setDocName('PDF VIEWER');
    setDocFileSize(null);
    setTotalPages(0);
    setOutline([]);
    setCurrentPage(1);
    setRotation(0);
    setFitMode('none');
    setSidebarOpen(false);
    setSearchOpen(false);
    setCachedPageCount(0);
    setEstimatedVramMb(0);
    pageTextCacheRef.current.clear();
    setSearchQuery('');
    setSearchMatches([]);
    setActiveMatchIdx(-1);
    requestZoom(1.0);
  }, [requestZoom]);

  const loadSampleBook = useCallback(() => {
    activeTaskRef.current?.destroy();
    activeTaskRef.current = null;
    setPdfDoc(null);
    setHasDocument(true);
    setIsSample(true);
    setDocId(SAMPLE_DOC_ID);
    setDocName(SAMPLE_DOC_NAME);
    setDocFileSize(null);
    setTotalPages(SAMPLE_PAGES.length);
    setBasePageSize({ width: 612, height: 792 });
    setOutline(SAMPLE_OUTLINE);
    setRotation(0);
    setErrorMsg(null);
    setSidebarOpen(true);

    const saved = parseSavedPage(
      localStorage.getItem(getLastPageStorageKey(SAMPLE_DOC_ID)),
      SAMPLE_PAGES.length
    );
    setCurrentPage(saved);
    setScrollRequest({ page: saved, seq: Date.now() });
    setFitMode('none');
    requestZoom(1.0);
    if (saved > 1) {
      showToast(`Resumed at page ${saved}`);
    }
  }, [requestZoom, showToast]);

  const loadRealPdfFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setErrorMsg('Please select a valid .pdf file.');
        return;
      }

      setErrorMsg(null);
      try {
        const buffer = await file.arrayBuffer();
        const task = pdfjsLib.getDocument({ data: buffer });
        const doc = await task.promise;

        activeTaskRef.current?.destroy();
        activeTaskRef.current = task;

        const firstPage = await doc.getPage(1);
        const firstVp = firstPage.getViewport({ scale: 1 });

        let extractedOutline: OutlineNode[] = [];
        try {
          const raw = await doc.getOutline();
          if (raw && raw.length > 0) {
            const flatten = async (items: typeof raw, depth: number) => {
              for (let i = 0; i < items.length; i++) {
                const item = items[i];
                let pageNum = 1;
                if (typeof item.dest === 'string') {
                  const resolved = await doc.getDestination(item.dest);
                  if (resolved?.[0]) {
                    pageNum = (await doc.getPageIndex(resolved[0])) + 1;
                  }
                } else if (Array.isArray(item.dest) && item.dest[0]) {
                  pageNum = (await doc.getPageIndex(item.dest[0])) + 1;
                }
                extractedOutline.push({
                  id: `${depth}-${i}-${item.title}`,
                  title: item.title || 'Untitled',
                  page: clampPage(pageNum, doc.numPages),
                  depth,
                });
                if (item.items?.length) {
                  await flatten(item.items, Math.min(depth + 1, 3));
                }
              }
            };
            await flatten(raw, 0);
          }
        } catch {
          extractedOutline = [];
        }

        const newId = `local:${file.name}:${file.size}`;
        const savedPage = parseSavedPage(
          localStorage.getItem(getLastPageStorageKey(newId)),
          doc.numPages
        );

        setPdfDoc(doc);
        setHasDocument(true);
        setIsSample(false);
        setDocId(newId);
        setDocName(file.name);
        setDocFileSize(file.size);
        setTotalPages(doc.numPages);
        setBasePageSize({
          width: Math.round(firstVp.width),
          height: Math.round(firstVp.height),
        });
        setOutline(extractedOutline);
        setRotation(0);
        setSidebarOpen(true);
        setCurrentPage(savedPage);
        setScrollRequest({ page: savedPage, seq: Date.now() });
        setFitMode('none');
        requestZoom(1.0);

        showToast(
          savedPage > 1
            ? `Resumed ${file.name} at page ${savedPage}`
            : `Opened ${file.name} (${doc.numPages} pages)`
        );
      } catch {
        setErrorMsg('Could not open that PDF. Make sure it is unencrypted and valid.');
      }
    },
    [requestZoom, showToast]
  );

  const handleTogglePresentation = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        showToast('Fullscreen presentation mode is unavailable here');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [showToast]);

  const handleDownloadCppZip = useCallback(async () => {
    const zip = new JSZip();
    for (const file of CPP_PROJECT_FILES) {
      zip.file(file.path, file.content);
    }
    try {
      const icoRes = await fetch('./app.ico');
      if (icoRes.ok) {
        zip.file('resources/app.ico', await icoRes.arrayBuffer());
      }
    } catch {
      // ignore if offline
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pdf-viewer-windows-cpp.zip';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded pdf-viewer-windows-cpp.zip');
  }, [showToast]);

  const handleCacheStatsChange = useCallback((count: number, mb: number) => {
    setCachedPageCount(count);
    setEstimatedVramMb(mb);
  }, []);

  // Clear extracted text cache whenever the active document changes
  useEffect(() => {
    pageTextCacheRef.current.clear();
    setSearchMatches([]);
    setActiveMatchIdx(-1);
  }, [docId]);

  const getPagePlainText = useCallback(
    async (pageNum: number): Promise<string> => {
      const cached = pageTextCacheRef.current.get(pageNum);
      if (cached !== undefined) return cached;

      if (isSample) {
        const sp = SAMPLE_PAGES[pageNum - 1];
        const text = sp ? getSamplePageSearchText(sp) : '';
        pageTextCacheRef.current.set(pageNum, text);
        return text;
      }

      if (!pdfDoc) return '';
      const page = await pdfDoc.getPage(pageNum);
      const tc = await page.getTextContent();
      const text = tc.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      pageTextCacheRef.current.set(pageNum, text);
      return text;
    },
    [isSample, pdfDoc]
  );

  // Full-document asynchronous word search across all pages
  useEffect(() => {
    const q = searchQuery;
    if (!hasDocument || !q) {
      setSearchMatches([]);
      setActiveMatchIdx(-1);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      const all: TextMatch[] = [];
      for (let p = 1; p <= totalPages; p++) {
        if (cancelled) return;
        try {
          const text = await getPagePlainText(p);
          if (cancelled) return;
          const hits = findMatchesInText(text, q, p, searchMatchCase);
          if (hits.length > 0) all.push(...hits);
        } catch {
          // Skip unreadable pages without breaking search
        }
      }
      if (cancelled) return;
      setSearchMatches(all);
      setIsSearching(false);
      if (all.length > 0) {
        const firstOnOrAfter = all.findIndex((m) => m.pageNumber >= currentPage);
        const targetIdx = firstOnOrAfter >= 0 ? firstOnOrAfter : 0;
        setActiveMatchIdx(targetIdx);
        setActiveMatchSeq((s) => s + 1);
        const targetPage = all[targetIdx].pageNumber;
        if (targetPage !== currentPage) {
          setCurrentPage(targetPage);
          setScrollRequest((prev) => ({ page: targetPage, seq: (prev?.seq ?? 0) + 1 }));
        }
      } else {
        setActiveMatchIdx(-1);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // Intentionally omit currentPage so scrolling doesn't reset the search results
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasDocument, searchQuery, searchMatchCase, totalPages, getPagePlainText]);

  const handleStepMatch = useCallback(
    (delta: 1 | -1) => {
      if (searchMatches.length === 0) return;
      const nextIdx = stepMatchIndex(activeMatchIdx, searchMatches.length, delta);
      setActiveMatchIdx(nextIdx);
      setActiveMatchSeq((s) => s + 1);
      const match = searchMatches[nextIdx];
      if (match) {
        setCurrentPage(match.pageNumber);
        setScrollRequest((prev) => ({ page: match.pageNumber, seq: (prev?.seq ?? 0) + 1 }));
      }
    },
    [searchMatches, activeMatchIdx]
  );

  const handleCopyPageText = useCallback(async () => {
    if (!hasDocument) return;
    try {
      const text = await getPagePlainText(currentPage);
      if (!text) {
        showToast('No selectable text found on this page');
        return;
      }
      await navigator.clipboard.writeText(text);
      showToast(`Copied page ${currentPage} text`);
    } catch {
      showToast('Select text and press Ctrl+C to copy');
    }
  }, [hasDocument, currentPage, getPagePlainText, showToast]);

  // Show subtle confirmation when user copies selected text directly from the PDF
  useEffect(() => {
    function onCopy() {
      const sel = window.getSelection()?.toString() ?? '';
      if (sel.trim().length > 0 && hasDocument) {
        showToast(`Copied ${sel.trim().length} characters`);
      }
    }
    window.addEventListener('copy', onCopy);
    return () => window.removeEventListener('copy', onCopy);
  }, [hasDocument, showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'f' && hasDocument) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'c' && hasDocument) {
        e.preventDefault();
        handleCopyPageText();
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setFilterOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handleZoomIn();
      } else if (mod && e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === 'F5') {
        e.preventDefault();
        handleTogglePresentation();
      } else if (e.key === 'Escape') {
        setFilterOpen(false);
        setSearchOpen(false);
        setPropertiesOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasDocument, handleCopyPageText, handleZoomIn, handleZoomOut, handleTogglePresentation]);

  const filterVisuals = computeFilterVisuals(filterSettings);

  return (
    <div
      className="relative w-screen h-screen flex flex-col overflow-hidden theme-app-bg theme-brand-text"
      style={
        filterSettings.tintEntireWindow && filterVisuals.isActive
          ? { filter: filterVisuals.brightnessCss }
          : undefined
      }
      onDragOver={(e) => {
        if (!hasDocument) {
          e.preventDefault();
          setDraggingHome(true);
        }
      }}
      onDragLeave={(e) => {
        if (!hasDocument && e.currentTarget === e.target) {
          setDraggingHome(false);
        }
      }}
      onDrop={(e) => {
        if (!hasDocument) {
          e.preventDefault();
          setDraggingHome(false);
          const file = e.dataTransfer.files?.[0];
          if (file) loadRealPdfFile(file);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadRealPdfFile(file);
          e.target.value = '';
        }}
      />

      <TopToolbar
        hasDocument={hasDocument}
        docName={docName}
        currentPage={currentPage}
        totalPages={totalPages}
        zoom={zoom}
        fitMode={fitMode}
        continuousScroll={continuousScroll}
        dualPage={dualPage}
        sidebarOpen={sidebarOpen}
        darkMode={darkMode}
        filterOpen={filterOpen}
        filterActive={filterVisuals.isActive}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleSearch={() => {
          if (!hasDocument) return;
          setSearchOpen((v) => !v);
        }}
        onOpenFile={() => fileInputRef.current?.click()}
        onLoadSample={loadSampleBook}
        onCloseDocument={closeDocument}
        onJumpToPage={jumpToPage}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onToggleFilter={() => setFilterOpen((v) => !v)}
        onRotate={handleRotate}
        onSetFitMode={(mode) => applyFitMode(mode)}
        onToggleContinuous={() => setContinuousScroll((v) => !v)}
        onToggleDualPage={() => setDualPage((v) => !v)}
        onTogglePresentation={handleTogglePresentation}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCppSource={() => setCppModalOpen(true)}
        onShowProperties={() => setPropertiesOpen(true)}
        onResetSavedPage={() => {
          if (!docId) return;
          try {
            localStorage.removeItem(getLastPageStorageKey(docId));
          } catch {
            // ignore
          }
          jumpToPage(1);
          showToast('Saved reading position cleared');
        }}
      />

      {/* Main body: Empty Landing Screen (default) or PDF Reader Workspace */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {!hasDocument ? (
          <div
            className="relative flex-1 min-w-0 h-full flex"
            style={
              !filterSettings.tintEntireWindow && filterVisuals.isActive
                ? { filter: filterVisuals.brightnessCss }
                : undefined
            }
          >
            <EmptyLandingState
              onOpenFile={() => fileInputRef.current?.click()}
              onLoadSample={loadSampleBook}
            />

            {draggingHome && (
              <div className="absolute inset-0 z-40 bg-black/35 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
                <div
                  className="px-10 py-8 rounded-2xl theme-surface border-2 border-dashed shadow-2xl flex flex-col items-center gap-3"
                  style={{ borderColor: 'var(--accent)' }}
                >
                  <FileUp className="w-10 h-10 theme-accent-text" />
                  <p className="text-[16px] font-semibold theme-brand-text">
                    Drop PDF to open locally
                  </p>
                </div>
              </div>
            )}

            {!filterSettings.tintEntireWindow && filterVisuals.isActive && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 transition-colors duration-200 mix-blend-multiply"
                style={{ backgroundColor: filterVisuals.tintRgba }}
              />
            )}
          </div>
        ) : (
          <>
            <SidebarPanel
              open={sidebarOpen}
              activeTab={sidebarTab}
              searchOpen={false}
              currentPage={currentPage}
              totalPages={totalPages}
              isSample={isSample}
              pdfDoc={pdfDoc}
              outline={outline}
              bookmarks={bookmarks}
              cachedPageCount={cachedPageCount}
              estimatedVramMb={estimatedVramMb}
              bufferPadding={memoryConfig.bufferPadding}
              onSelectTab={setSidebarTab}
              onCloseSearch={() => setSearchOpen(false)}
              onJumpToPage={jumpToPage}
              onToggleBookmark={handleToggleBookmark}
              onOpenCppFile={(path) => {
                setCppSelectedPath(path);
                setCppModalOpen(true);
              }}
              onDownloadCppZip={handleDownloadCppZip}
            />

            <div
              className="relative flex-1 min-w-0 h-full flex overflow-hidden"
              style={
                !filterSettings.tintEntireWindow && filterVisuals.isActive
                  ? { filter: filterVisuals.brightnessCss }
                  : undefined
              }
            >
              <PdfViewport
                isSample={isSample}
                pdfDoc={pdfDoc}
                pageCount={totalPages}
                basePageWidth={basePageSize.width}
                basePageHeight={basePageSize.height}
                zoom={zoom}
                committedZoom={committedZoom}
                rotation={rotation}
                dprMultiplier={memoryConfig.dprMultiplier}
                bufferPadding={memoryConfig.bufferPadding}
                continuousScroll={continuousScroll}
                dualPage={dualPage}
                invertColors={invertColors}
                currentPage={currentPage}
                scrollRequest={scrollRequest}
                searchQuery={searchOpen ? searchQuery : ''}
                searchMatchCase={searchMatchCase}
                activeMatchPage={
                  searchOpen && activeMatchIdx >= 0
                    ? (searchMatches[activeMatchIdx]?.pageNumber ?? null)
                    : null
                }
                activeMatchIndexOnPage={
                  searchOpen && activeMatchIdx >= 0
                    ? (searchMatches[activeMatchIdx]?.indexOnPage ?? null)
                    : null
                }
                activeMatchSeq={activeMatchSeq}
                onVisiblePageChange={setCurrentPage}
                onViewportSizeChange={handleViewportSizeChange}
                onZoomWheel={handleZoomWheel}
                onFileDropped={loadRealPdfFile}
                onCacheStatsChange={handleCacheStatsChange}
              />

              {!filterSettings.tintEntireWindow && filterVisuals.isActive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 transition-colors duration-200 mix-blend-multiply"
                  style={{ backgroundColor: filterVisuals.tintRgba }}
                />
              )}
            </div>

            <FloatingZoomControls
              zoom={zoom}
              fitToWidth={fitMode === 'width'}
              isSettlingZoom={isSettlingZoom}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onToggleFitToWidth={handleToggleFitToWidth}
            />
          </>
        )}
      </div>

      {/* Entire-window Blue Light Filter overlay */}
      {filterSettings.tintEntireWindow && filterVisuals.isActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[60] transition-colors duration-200 mix-blend-multiply"
          style={{ backgroundColor: filterVisuals.tintRgba }}
        />
      )}

      {/* Floating Find Words bar (Ctrl+F) */}
      <FindBar
        open={searchOpen && hasDocument}
        query={searchQuery}
        matchCase={searchMatchCase}
        activeIndex={activeMatchIdx}
        totalMatches={searchMatches.length}
        searching={isSearching}
        onQueryChange={setSearchQuery}
        onToggleMatchCase={() => setSearchMatchCase((v) => !v)}
        onPrev={() => handleStepMatch(-1)}
        onNext={() => handleStepMatch(1)}
        onCopyPageText={handleCopyPageText}
        onClose={() => setSearchOpen(false)}
      />

      {/* Blue Light Filter popover */}
      <BlueLightPopover
        open={filterOpen}
        settings={filterSettings}
        onChange={setFilterSettings}
        onReset={() => setFilterSettings(DEFAULT_BLUE_LIGHT)}
        onClose={() => setFilterOpen(false)}
      />

      {/* Settings modal with 4-theme picker matching Images 3 & 4 */}
      <SettingsModal
        open={settingsOpen}
        darkMode={darkMode}
        theme={theme}
        memoryProfile={memoryProfile}
        continuousScroll={continuousScroll}
        dualPage={dualPage}
        invertColors={invertColors}
        blueLightActive={filterVisuals.isActive}
        onClose={() => setSettingsOpen(false)}
        onSetDarkMode={setDarkMode}
        onSetTheme={setTheme}
        onSetMemoryProfile={setMemoryProfile}
        onToggleContinuous={() => setContinuousScroll((v) => !v)}
        onToggleDualPage={() => setDualPage((v) => !v)}
        onToggleInvertColors={() => setInvertColors((v) => !v)}
        onOpenBlueLightFilter={() => setFilterOpen(true)}
      />

      {/* Document Properties dialog */}
      {propertiesOpen && hasDocument && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Document properties"
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPropertiesOpen(false);
          }}
        >
          <div className="theme-surface border w-full max-w-[380px] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b theme-border flex items-center justify-between">
              <h2 className="text-[14.5px] font-semibold theme-brand-text">Properties</h2>
              <button
                type="button"
                onClick={() => setPropertiesOpen(false)}
                aria-label="Close properties"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#71717A] theme-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-4">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">File</span>
                <span className="font-medium theme-brand-text truncate">{docName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Pages</span>
                <span className="tabular-nums theme-brand-text">{totalPages}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Page size</span>
                <span className="tabular-nums theme-brand-text">
                  {basePageSize.width} × {basePageSize.height} pt
                </span>
              </div>
              {docFileSize !== null && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#71717A] dark:text-[#A1A1AA]">Size</span>
                  <span className="tabular-nums theme-brand-text">
                    {(docFileSize / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Memory profile</span>
                <span className="theme-brand-text">{memoryConfig.label}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* C++17 + MuPDF + Dear ImGui (DirectX 11) source viewer */}
      <CppSourceModal
        open={cppModalOpen}
        selectedPath={cppSelectedPath}
        onSelectPath={setCppSelectedPath}
        onClose={() => setCppModalOpen(false)}
        onDownloadZip={handleDownloadCppZip}
      />

      {errorMsg && (
        <div
          role="alert"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#991B1B] text-white text-[13px] font-medium shadow-lg flex items-center gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-white/80 hover:text-white underline text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {toastMsg && !errorMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl theme-fab text-white text-[12.5px] font-medium shadow-lg pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

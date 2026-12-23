import { useEffect, useState, type ReactNode } from 'react';
import { Check, Code2, Copy, Download, FileCode2, X } from 'lucide-react';
import { CPP_PROJECT_FILES, type CppSourceFile } from '../data/cppProjectFiles';

const CPP_KEYWORDS =
  /\b(class|struct|public|private|protected|const|constexpr|static|return|if|else|for|while|switch|case|break|continue|bool|int|float|double|void|char|size_t|auto|nullptr|true|false|inline|enum|using|namespace|sizeof|reinterpret_cast|static_cast)\b/g;

function renderHighlightedLine(line: string, lang: CppSourceFile['language']): ReactNode {
  if (!line) return ' ';
  const trimmed = line.trimStart();

  if (lang === 'markdown') {
    if (trimmed.startsWith('#')) {
      return <span className="text-[#FDBA74] font-semibold">{line}</span>;
    }
    if (trimmed.startsWith('-') || /^\d+\./.test(trimmed)) {
      return <span className="text-[#E2E8F0]">{line}</span>;
    }
    return <span className="text-[#CBD5E1]">{line}</span>;
  }

  if (lang === 'cmake') {
    if (trimmed.startsWith('#')) return <span className="text-[#6B7E96] italic">{line}</span>;
    return <span className="text-[#93C5FD]">{line}</span>;
  }

  // Full comment lines & preprocessor lines
  if (trimmed.startsWith('//')) {
    return <span className="text-[#6B7E96] italic">{line}</span>;
  }
  if (trimmed.startsWith('#')) {
    return <span className="text-[#F472B6]">{line}</span>;
  }

  // Split trailing inline comment safely
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const parts: ReactNode[] = [];
  let lastIndex = 0;
  CPP_KEYWORDS.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CPP_KEYWORDS.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      parts.push(codePart.slice(lastIndex, match.index));
    }
    parts.push(
      <span key={match.index} className="text-[#93C5FD]">
        {match[0]}
      </span>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < codePart.length) {
    parts.push(codePart.slice(lastIndex));
  }

  if (commentPart) {
    parts.push(
      <span key="cmt" className="text-[#6B7E96] italic">
        {commentPart}
      </span>
    );
  }
  return parts;
}

interface CppSourceModalProps {
  open: boolean;
  selectedPath: string;
  onSelectPath: (path: string) => void;
  onClose: () => void;
  onDownloadZip: () => void;
}

export function CppSourceModal({
  open,
  selectedPath,
  onSelectPath,
  onClose,
  onDownloadZip,
}: CppSourceModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    setCopied(false);
  }, [selectedPath]);

  if (!open) return null;

  const activeFile =
    CPP_PROJECT_FILES.find((f) => f.path === selectedPath) ?? CPP_PROJECT_FILES[0];
  const lines = activeFile.content.split('\n');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in sandbox; silently ignore
    }
  }

  function handleDownloadSingle() {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.label;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="C++ MuPDF Dear ImGui source code"
      className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4 max-sm:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1160px] h-[86vh] max-sm:h-full max-sm:rounded-none rounded-2xl bg-white dark:bg-[#14171F] border border-[#E5E0D8] dark:border-[#262C38] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-[56px] shrink-0 px-5 flex items-center justify-between gap-4 border-b border-[#EAE3DC] dark:border-[#262C38] bg-[#FCF9F5] dark:bg-[#171B24]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Code2 className="w-5 h-5 text-[#EA5826] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-[14.5px] font-bold text-[#1C1917] dark:text-white truncate">
                C++17 + MuPDF + Dear ImGui (DirectX 11) Source
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadZip}
              className="px-3.5 py-1.5 rounded-lg bg-[#EA5826] hover:bg-[#D64A1C] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close source viewer"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#57534E] dark:text-[#94A3B8] hover:bg-[#EFEAE4] dark:hover:bg-[#232936] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Split explorer + code editor */}
        <div className="flex-1 min-h-0 flex max-sm:flex-col">
          {/* File list */}
          <nav
            aria-label="Project source files"
            className="w-[248px] max-sm:w-full max-sm:h-[140px] shrink-0 overflow-y-auto reader-scroll border-r max-sm:border-r-0 max-sm:border-b border-[#EAE3DC] dark:border-[#262C38] bg-[#F8F4EE] dark:bg-[#11141B] p-2.5 space-y-0.5"
          >
            {CPP_PROJECT_FILES.map((file) => {
              const active = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectPath(file.path)}
                  className={`w-full px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FDE9E1] dark:bg-[#3A221A] text-[#C2410C] dark:text-[#FDBA74]'
                      : 'text-[#292524] dark:text-[#CBD5E1] hover:bg-[#EFEAE3] dark:hover:bg-[#1C212B]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-code text-[12px] font-medium">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <span className="truncate">{file.path}</span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Code view */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#161922] text-[#E6EDF3]">
            <div className="h-[44px] shrink-0 px-4 flex items-center justify-between gap-3 border-b border-[#262C38] bg-[#1B1F2A]">
              <div className="min-w-0">
                <span className="font-code text-[12px] font-medium text-white">
                  {activeFile.path}
                </span>
                <span className="hidden md:inline text-[11.5px] text-[#94A3B8] ml-3 truncate">
                  {activeFile.summary}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2.5 py-1 rounded-md bg-[#272D3B] hover:bg-[#323A4C] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSingle}
                  className="px-2.5 py-1 rounded-md bg-[#272D3B] hover:bg-[#323A4C] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save file
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto reader-scroll p-4 font-code text-[12.5px] leading-[1.6]">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, i) => (
                    <tr key={i} className="hover:bg-white/[0.03]">
                      <td className="w-10 pr-4 text-right select-none text-[#526074] tabular-nums align-top">
                        {i + 1}
                      </td>
                      <td className="whitespace-pre text-[#E2E8F0]">
                        {renderHighlightedLine(line, activeFile.language)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';
import type { SamplePage } from '../data/sampleBook';
import { COVER_TOWER_IMAGE, COVER_WIND_IMAGE } from '../data/sampleBook';
import { splitTextWithHighlights } from '../utils/searchLogic';

export function getSamplePageSearchText(page: SamplePage): string {
  const parts: string[] = [];
  if (page.chapterLabel) parts.push(page.chapterLabel);
  if (page.heading) parts.push(page.heading);
  if (page.subheading) parts.push(page.subheading);
  if (page.paragraphs) parts.push(...page.paragraphs);
  if (page.equation) {
    parts.push(page.equation.formula);
    parts.push(page.equation.caption);
  }
  if (page.tableRows) {
    for (const row of page.tableRows) {
      parts.push(`${row.col1} ${row.col2} ${row.col3}`);
    }
  }
  if (page.footnote) parts.push(page.footnote);
  return parts.join('\n');
}

interface SamplePageViewProps {
  page: SamplePage;
  compact?: boolean;
  searchQuery?: string;
  matchCase?: boolean;
  activeMatchIndexOnPage?: number | null;
}

function renderHighlighted(
  text: string,
  query: string,
  matchCase: boolean,
  counter: { value: number },
  activeIndex: number | null
): ReactNode {
  if (!query || !text) return text;
  const parts = splitTextWithHighlights(text, query, matchCase, counter.value);
  const hits = parts.filter((p) => p.isMatch).length;
  counter.value += hits;
  if (hits === 0) return text;
  return parts.map((part, i) =>
    part.isMatch ? (
      <mark
        key={i}
        data-active-match={part.matchIndex === activeIndex ? 'true' : undefined}
        className={`sample-find-match ${part.matchIndex === activeIndex ? 'is-active' : ''}`}
      >
        {part.text}
      </mark>
    ) : (
      part.text
    )
  );
}

function EngineeringDiagram({ type }: { type: NonNullable<SamplePage['diagram']> }) {
  if (type === 'single-line') {
    return (
      <svg viewBox="0 0 520 140" className="w-full h-auto" role="img" aria-label="Single-line power system diagram">
        <rect x="0" y="0" width="520" height="140" rx="6" fill="#F8F7F4" stroke="#E2DDD5" />
        {/* Generator */}
        <circle cx="56" cy="70" r="24" fill="#FFFFFF" stroke="#0F2D4A" strokeWidth="2" />
        <text x="56" y="75" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0F2D4A">G</text>
        <text x="56" y="114" textAnchor="middle" fontSize="10" fill="#57534E">11 kV</text>
        {/* Line to T1 */}
        <line x1="80" y1="70" x2="140" y2="70" stroke="#0F2D4A" strokeWidth="2" />
        {/* Step-up transformer */}
        <circle cx="156" cy="70" r="16" fill="none" stroke="#EA5826" strokeWidth="2" />
        <circle cx="176" cy="70" r="16" fill="none" stroke="#EA5826" strokeWidth="2" />
        <text x="166" y="114" textAnchor="middle" fontSize="10" fill="#57534E">Step-Up T1</text>
        {/* EHV Transmission line */}
        <line x1="192" y1="70" x2="328" y2="70" stroke="#0F2D4A" strokeWidth="2.5" />
        <rect x="234" y="42" width="52" height="18" rx="3" fill="#0F2D4A" />
        <text x="260" y="54" textAnchor="middle" fontSize="9" fontWeight="600" fill="#FFFFFF">400 kV</text>
        {/* Step-down transformer */}
        <circle cx="344" cy="70" r="16" fill="none" stroke="#EA5826" strokeWidth="2" />
        <circle cx="364" cy="70" r="16" fill="none" stroke="#EA5826" strokeWidth="2" />
        <text x="354" y="114" textAnchor="middle" fontSize="10" fill="#57534E">Step-Down T2</text>
        {/* Load */}
        <line x1="380" y1="70" x2="438" y2="70" stroke="#0F2D4A" strokeWidth="2" />
        <polygon points="438,56 476,70 438,84" fill="#FFFFFF" stroke="#0F2D4A" strokeWidth="2" />
        <text x="454" y="114" textAnchor="middle" fontSize="10" fill="#57534E">Load 33 kV</text>
      </svg>
    );
  }

  if (type === 'transmission-abcd') {
    return (
      <svg viewBox="0 0 520 150" className="w-full h-auto" role="img" aria-label="ABCD two-port network diagram">
        <rect x="0" y="0" width="520" height="150" rx="6" fill="#F8F7F4" stroke="#E2DDD5" />
        <line x1="48" y1="54" x2="170" y2="54" stroke="#0F2D4A" strokeWidth="2" />
        <line x1="48" y1="106" x2="170" y2="106" stroke="#0F2D4A" strokeWidth="2" />
        <polygon points="118,48 130,54 118,60" fill="#EA5826" />
        <text x="100" y="42" textAnchor="middle" fontSize="11" fontWeight="600" fill="#EA5826">I_s</text>
        <text x="64" y="84" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F2D4A">V_s</text>

        <rect x="170" y="34" width="180" height="92" rx="6" fill="#FFFFFF" stroke="#0F2D4A" strokeWidth="2" />
        <text x="260" y="72" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0F2D4A">A   B</text>
        <text x="260" y="96" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0F2D4A">C   D</text>
        <text x="260" y="140" textAnchor="middle" fontSize="10" fill="#57534E">Reciprocal network: AD − BC = 1</text>

        <line x1="350" y1="54" x2="472" y2="54" stroke="#0F2D4A" strokeWidth="2" />
        <line x1="350" y1="106" x2="472" y2="106" stroke="#0F2D4A" strokeWidth="2" />
        <polygon points="396,48 408,54 396,60" fill="#EA5826" />
        <text x="418" y="42" textAnchor="middle" fontSize="11" fontWeight="600" fill="#EA5826">I_r</text>
        <text x="456" y="84" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F2D4A">V_r</text>
      </svg>
    );
  }

  if (type === 'power-triangle') {
    return (
      <svg viewBox="0 0 520 175" className="w-full h-auto" role="img" aria-label="Complex power triangle diagram">
        <rect x="0" y="0" width="520" height="175" rx="6" fill="#F8F7F4" stroke="#E2DDD5" />
        <polygon points="100,136 372,136 372,34" fill="#FDE9E1" stroke="#0F2D4A" strokeWidth="2" />
        <path d="M 142 136 A 42 42 0 0 0 137 122" fill="none" stroke="#EA5826" strokeWidth="2" />
        <text x="155" y="128" fontSize="12" fontWeight="600" fill="#EA5826">φ</text>
        <text x="236" y="156" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F2D4A">Active Power P (kW)</text>
        <text x="386" y="88" fontSize="12" fontWeight="700" fill="#EA5826">Reactive Q (kVAR)</text>
        <text x="220" y="72" fontSize="12" fontWeight="700" fill="#0F2D4A" transform="rotate(-21 220 72)">Apparent Power S (kVA)</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 520 165" className="w-full h-auto" role="img" aria-label="Power-angle swing curve diagram">
      <rect x="0" y="0" width="520" height="165" rx="6" fill="#F8F7F4" stroke="#E2DDD5" />
      <line x1="56" y1="132" x2="478" y2="132" stroke="#1C1917" strokeWidth="1.5" />
      <line x1="56" y1="22" x2="56" y2="132" stroke="#1C1917" strokeWidth="1.5" />
      <path d="M 56 132 Q 160 12 264 132" fill="none" stroke="#0F2D4A" strokeWidth="2.5" />
      <path d="M 56 132 Q 160 54 264 132" fill="none" stroke="#EA5826" strokeWidth="2" strokeDasharray="5 4" />
      <line x1="56" y1="90" x2="462" y2="90" stroke="#64748B" strokeWidth="1.5" strokeDasharray="3 3" />
      <text x="454" y="82" textAnchor="end" fontSize="10" fontWeight="600" fill="#475569">P_m (mechanical)</text>
      <text x="160" y="36" textAnchor="middle" fontSize="10" fontWeight="600" fill="#0F2D4A">Pre-fault curve</text>
      <text x="160" y="106" textAnchor="middle" fontSize="10" fontWeight="600" fill="#EA5826">Faulted curve</text>
      <text x="266" y="148" textAnchor="middle" fontSize="10" fill="#57534E">Rotor angle δ (deg)</text>
    </svg>
  );
}

export function SamplePageView({
  page,
  compact = false,
  searchQuery = '',
  matchCase = false,
  activeMatchIndexOnPage = null,
}: SamplePageViewProps) {
  const matchCounter = { value: 0 };
  const hl = (txt: string) =>
    compact ? txt : renderHighlighted(txt, searchQuery, matchCase, matchCounter, activeMatchIndexOnPage);

  if (page.kind === 'cover') {
    return (
      <div className="w-full h-full flex flex-col bg-white overflow-hidden select-none">
        {/* Top coral band matching screenshot */}
        <div className="w-full shrink-0 bg-[#F2652E]" style={{ height: '10.5%' }} />

        {/* Main deep navy cover body with split title + two editorial photographs */}
        <div className="flex-1 min-h-0 flex bg-[#082A4D]">
          <div className="w-[57%] flex flex-col justify-between p-[8%]">
            <div className="mt-[10%]">
              <h1
                className="font-editorial font-bold text-[#F2652E] leading-[1.08] tracking-tight"
                style={{ fontSize: compact ? '13px' : 'clamp(28px, 3.6vw, 48px)' }}
              >
                Electrical
                <br />
                Power
                <br />
                Systems
              </h1>
            </div>

            <div className="pb-[4%]">
              <p
                className="font-sans font-bold tracking-wide text-white text-right"
                style={{ fontSize: compact ? '6px' : 'clamp(13px, 1.3vw, 18px)' }}
              >
                C. L. WADHWA
              </p>
            </div>
          </div>

          <div className="w-[43%] flex flex-col bg-[#061F38]">
            <div className="flex-1 min-h-0 overflow-hidden bg-[#1D3E5E]">
              <img
                src={COVER_WIND_IMAGE}
                alt="Wind turbines across rolling hills"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-h-0 overflow-hidden bg-[#0F263D]">
              <img
                src={COVER_TOWER_IMAGE}
                alt="High-voltage electrical transmission tower at sunset"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Bottom academic purple publisher strip matching screenshot */}
        <div
          className="w-full shrink-0 bg-[#8E1B7A] flex items-center px-[5%] gap-[3%]"
          style={{ height: '14%' }}
        >
          <div
            className="bg-white/95 rounded-[2px] flex items-center justify-center font-editorial font-bold text-[#8E1B7A] shrink-0"
            style={{
              width: compact ? '12px' : '38px',
              height: compact ? '16px' : '48px',
              fontSize: compact ? '7px' : '22px',
            }}
          >
            S
          </div>
          <span
            className="font-editorial text-white font-semibold tracking-wide truncate"
            style={{ fontSize: compact ? '5.5px' : '15px' }}
          >
            New Academic Science
          </span>
        </div>
      </div>
    );
  }

  if (page.kind === 'title') {
    return (
      <div
        className={`w-full h-full bg-white text-[#1C1917] flex flex-col items-center justify-between px-[12%] py-[18%] ${
          compact ? 'select-none' : 'select-text sample-text-selectable'
        }`}
      >
        <div className="text-center mt-[8%]">
          <h2
            className="font-editorial font-bold leading-snug text-[#111827]"
            style={{ fontSize: compact ? '8px' : '30px' }}
          >
            {page.heading ? hl(page.heading) : null}
          </h2>
          {!compact && page.subheading && (
            <p className="mt-4 text-sm text-[#57534E] font-editorial italic">
              {hl(page.subheading)}
            </p>
          )}
        </div>
        {!compact && (
          <div className="w-full border-t border-[#E7E5E4] pt-4 text-center text-xs text-[#78716C] tabular-nums">
            {page.footnote ? hl(page.footnote) : null}
          </div>
        )}
      </div>
    );
  }

  if (compact) {
    return (
      <div className="w-full h-full bg-white text-[#1C1917] p-[12%] flex flex-col gap-2 overflow-hidden select-none">
        <div className="text-[4.5px] font-semibold tracking-wide text-[#EA5826] truncate">
          {page.chapterLabel}
        </div>
        <div className="text-[5.5px] font-editorial font-bold leading-snug text-[#111827] truncate">
          {page.heading}
        </div>
        <div className="mt-0.5 space-y-[3.5px]">
          <div className="h-[2px] w-full bg-[#D6D3D1] rounded-full" />
          <div className="h-[2px] w-[92%] bg-[#D6D3D1] rounded-full" />
          <div className="h-[2px] w-[84%] bg-[#E7E5E4] rounded-full" />
          <div className="h-[2px] w-[95%] bg-[#E7E5E4] rounded-full" />
          <div className="h-[2px] w-[78%] bg-[#E7E5E4] rounded-full" />
        </div>
        {(page.equation || page.diagram || page.tableRows) && (
          <div className="mt-1 flex-1 max-h-[36%] rounded-[2px] bg-[#F5F2ED] border border-[#E7E5E4]" />
        )}
      </div>
    );
  }

  return (
    <article className="w-full h-full bg-white text-[#1C1917] flex flex-col justify-between px-[10%] py-[9%] select-text sample-text-selectable">
      <div>
        <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3 mb-7">
          <span className="text-xs font-semibold tracking-wide text-[#EA5826]">
            {page.chapterLabel ? hl(page.chapterLabel) : null}
          </span>
          <span className="text-xs text-[#78716C] tabular-nums">
            Electrical Power Systems · {page.pageNumber}
          </span>
        </div>

        <h2 className="font-editorial text-[26px] font-bold leading-tight text-[#111827] text-balance">
          {page.heading ? hl(page.heading) : null}
        </h2>
        {page.subheading && (
          <p className="mt-2 font-editorial text-[15px] italic text-[#57534E]">
            {hl(page.subheading)}
          </p>
        )}

        {page.paragraphs && (
          <div className="mt-6 space-y-4 font-editorial text-[15px] leading-[1.7] text-[#292524]">
            {page.paragraphs.map((text, idx) => (
              <p key={idx}>{hl(text)}</p>
            ))}
          </div>
        )}

        {page.diagram && (
          <div className="mt-7">
            <EngineeringDiagram type={page.diagram} />
          </div>
        )}

        {page.equation && (
          <div className="mt-7 rounded-lg bg-[#FAF8F5] border border-[#E7E2DA] px-5 py-4">
            <p className="font-code text-[15px] font-medium text-[#0F2D4A] text-center tracking-tight">
              {hl(page.equation.formula)}
            </p>
            <p className="mt-2 text-xs text-[#78716C] text-center">{hl(page.equation.caption)}</p>
          </div>
        )}

        {page.tableRows && (
          <div className="mt-6 border-t border-[#E7E5E4] divide-y divide-[#EFECE8]">
            {page.tableRows.map((row) => (
              <div
                key={row.col1}
                className="flex items-baseline justify-between gap-4 py-3 text-[14px]"
              >
                <span className="font-code text-xs text-[#EA5826] shrink-0">{hl(row.col1)}</span>
                <span className="flex-1 font-editorial text-[#1C1917]">{hl(row.col2)}</span>
                <span className="font-code text-xs text-[#57534E] tabular-nums shrink-0">
                  {hl(row.col3)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="pt-4 border-t border-[#EFECE8] flex items-center justify-between text-xs text-[#78716C]">
        <span>{hl(page.footnote ?? 'C. L. Wadhwa — Electrical Power Systems')}</span>
        <span className="tabular-nums font-medium">{page.pageNumber}</span>
      </footer>
    </article>
  );
}

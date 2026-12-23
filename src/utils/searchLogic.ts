export interface TextMatch {
  pageNumber: number;
  start: number;
  end: number;
  indexOnPage: number;
  snippet: string;
}

export interface TextHighlightPart {
  text: string;
  isMatch: boolean;
  matchIndex: number; // -1 if not a match
}

export function findMatchesInText(
  text: string,
  query: string,
  pageNumber: number,
  matchCase = false
): TextMatch[] {
  const needle = matchCase ? query : query.toLowerCase();
  if (!needle) return [];

  const haystack = matchCase ? text : text.toLowerCase();
  const matches: TextMatch[] = [];
  let from = 0;
  let indexOnPage = 0;

  while (from <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) break;

    const end = idx + needle.length;
    const snipStart = Math.max(0, idx - 24);
    const snipEnd = Math.min(text.length, end + 24);
    const snippet = text.slice(snipStart, snipEnd).replace(/\s+/g, ' ').trim();

    matches.push({
      pageNumber,
      start: idx,
      end,
      indexOnPage,
      snippet,
    });
    indexOnPage += 1;
    from = idx + Math.max(1, needle.length);
  }

  return matches;
}

export function stepMatchIndex(current: number, total: number, delta: 1 | -1): number {
  if (total <= 0) return -1;
  if (current < 0 || current >= total) return delta === 1 ? 0 : total - 1;
  return (current + delta + total) % total;
}

export function splitTextWithHighlights(
  text: string,
  query: string,
  matchCase = false,
  startMatchOffset = 0
): TextHighlightPart[] {
  if (!query || !text) {
    return [{ text, isMatch: false, matchIndex: -1 }];
  }

  const haystack = matchCase ? text : text.toLowerCase();
  const needle = matchCase ? query : query.toLowerCase();
  const parts: TextHighlightPart[] = [];

  let cursor = 0;
  let matchIdx = startMatchOffset;

  while (cursor <= haystack.length - needle.length) {
    const found = haystack.indexOf(needle, cursor);
    if (found === -1) break;

    if (found > cursor) {
      parts.push({ text: text.slice(cursor, found), isMatch: false, matchIndex: -1 });
    }
    parts.push({
      text: text.slice(found, found + needle.length),
      isMatch: true,
      matchIndex: matchIdx,
    });
    matchIdx += 1;
    cursor = found + Math.max(1, needle.length);
  }

  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), isMatch: false, matchIndex: -1 });
  }

  return parts.length > 0 ? parts : [{ text, isMatch: false, matchIndex: -1 }];
}

import type { Citation, RawCitationInput, SourceDocument } from './types.ts';

interface NormalizedMap {
  normalized: string;
  /** Maps each index in `normalized` back to its original character offset */
  indexMap: number[];
}

function normalizeWithMap(input: string): NormalizedMap {
  const chars: string[] = [];
  const indexMap: number[] = [];
  let inSpace = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      if (!inSpace && chars.length > 0) {
        chars.push(' ');
        indexMap.push(i);
        inSpace = true;
      }
      continue;
    }
    inSpace = false;
    // Normalize smart quotes and dashes to ASCII equivalents
    let mapped = ch.toLowerCase();
    if (mapped === '“' || mapped === '”') mapped = '"';
    else if (mapped === '‘' || mapped === '’') mapped = "'";
    else if (mapped === '—' || mapped === '–') mapped = '-';

    chars.push(mapped);
    indexMap.push(i);
  }

  // Trim trailing space if present
  if (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    indexMap.pop();
  }

  return { normalized: chars.join(''), indexMap };
}

function tokenize(text: string): Set<string> {
  const tokens = new Set<string>();
  const lowered = text.toLowerCase();
  const matches = lowered.match(/[a-z0-9]{2,}|[\u4e00-\u9fff]/g);
  if (!matches) return tokens;
  for (const token of matches) {
    tokens.add(token);
  }
  return tokens;
}

interface SentenceSpan {
  text: string;
  start: number;
  end: number;
}

function splitSentenceSpans(content: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const regex = /[^.!?\n。！？]+[.!?\n。！？]?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
    if (trimmed.length < (hasCjk ? 6 : 12)) continue;
    const leadingWs = raw.indexOf(trimmed);
    const start = match.index + leadingWs;
    spans.push({
      text: trimmed,
      start,
      end: start + trimmed.length,
    });
  }
  return spans;
}

function jaccardOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Resolves a source identifier by either exact `id` or `shortCode` (e.g. "S1").
 */
export function resolveSource(
  sourceIdOrCode: string,
  sources: SourceDocument[],
): SourceDocument | undefined {
  const target = sourceIdOrCode.trim().toLowerCase();
  return sources.find(
    (s) => s.id.toLowerCase() === target || s.shortCode.toLowerCase() === target,
  );
}

/**
 * Deterministically verifies a single citation quote against workspace sources.
 * Tier 1: Exact substring match -> status: 'exact', score: 1.0
 * Tier 2: Normalized case/whitespace/punctuation match -> status: 'fuzzy', score: 0.92
 * Tier 3: Sentence-level token Jaccard overlap >= 0.55 -> status: 'fuzzy', score: overlap
 * Otherwise -> status: 'unverified', offsets: -1
 */
export function verifyCitation(
  raw: RawCitationInput,
  sources: SourceDocument[],
  idPrefix = 'cit',
  index = 0,
): Citation {
  const source = resolveSource(raw.sourceId, sources);
  const quote = raw.quote.trim();
  const base: Citation = {
    id: `${idPrefix}-${index + 1}-${Math.random().toString(36).slice(2, 6)}`,
    label: source ? source.shortCode : raw.sourceId,
    sourceId: source ? source.id : raw.sourceId,
    quote,
    claim: raw.claim.trim(),
    status: 'unverified',
    startOffset: -1,
    endOffset: -1,
    score: 0,
  };

  if (!source || quote.length < 4) {
    return base;
  }

  // Tier 1: Exact verbatim substring match
  const exactIdx = source.content.indexOf(quote);
  if (exactIdx !== -1) {
    return {
      ...base,
      status: 'exact',
      startOffset: exactIdx,
      endOffset: exactIdx + quote.length,
      score: 1,
    };
  }

  // Tier 2: Case-insensitive & whitespace-normalized match mapped back to original offsets
  const normDoc = normalizeWithMap(source.content);
  const normQuote = normalizeWithMap(quote).normalized;
  if (normQuote.length >= 6) {
    const normIdx = normDoc.normalized.indexOf(normQuote);
    if (normIdx !== -1) {
      const origStart = normDoc.indexMap[normIdx];
      const lastNormIdx = normIdx + normQuote.length - 1;
      const origEnd = normDoc.indexMap[lastNormIdx] + 1;
      return {
        ...base,
        status: 'fuzzy',
        startOffset: origStart,
        endOffset: origEnd,
        score: 0.92,
      };
    }
  }

  // Tier 3: Best-matching sentence span by token Jaccard similarity
  const quoteTokens = tokenize(quote);
  const sentences = splitSentenceSpans(source.content);
  let bestScore = 0;
  let bestSpan: SentenceSpan | null = null;

  for (const span of sentences) {
    const score = jaccardOverlap(quoteTokens, tokenize(span.text));
    if (score > bestScore) {
      bestScore = score;
      bestSpan = span;
    }
  }

  if (bestSpan && bestScore >= 0.52) {
    return {
      ...base,
      status: 'fuzzy',
      startOffset: bestSpan.start,
      endOffset: bestSpan.end,
      score: Number(bestScore.toFixed(2)),
    };
  }

  return {
    ...base,
    score: Number(bestScore.toFixed(2)),
  };
}

export function verifyCitations(
  rawList: RawCitationInput[],
  sources: SourceDocument[],
  idPrefix = 'cit',
): Citation[] {
  return rawList.map((raw, idx) => verifyCitation(raw, sources, idPrefix, idx));
}

export interface ParsedLLMResponse {
  answer: string;
  rawCitations: RawCitationInput[];
}

/**
 * Extracts a trailing ```citations ... ``` JSON block from an LLM response.
 * Keeps the answer text clean while recovering structured citations safely.
 */
export function parseStructuredResponse(fullText: string): ParsedLLMResponse {
  const fenceRegex = /```citations\s*([\s\S]*?)```/i;
  const match = fullText.match(fenceRegex);
  if (!match) {
    return { answer: fullText.trim(), rawCitations: [] };
  }

  const cleanedAnswer = fullText.replace(fenceRegex, '').trim();
  const jsonPayload = match[1].trim();

  try {
    const parsed: unknown = JSON.parse(jsonPayload);
    if (!Array.isArray(parsed)) {
      return { answer: cleanedAnswer, rawCitations: [] };
    }
    const rawCitations: RawCitationInput[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).sourceId === 'string' &&
        typeof (item as Record<string, unknown>).quote === 'string'
      ) {
        const record = item as Record<string, unknown>;
        rawCitations.push({
          sourceId: record.sourceId as string,
          quote: record.quote as string,
          claim: typeof record.claim === 'string' ? record.claim : '',
        });
      }
    }
    return { answer: cleanedAnswer, rawCitations };
  } catch {
    return { answer: cleanedAnswer, rawCitations: [] };
  }
}

export function computeVerificationStats(citations: Citation[]): {
  total: number;
  exact: number;
  fuzzy: number;
  unverified: number;
  verifiedRate: number;
} {
  const total = citations.length;
  let exact = 0;
  let fuzzy = 0;
  let unverified = 0;

  for (const c of citations) {
    if (c.status === 'exact') exact++;
    else if (c.status === 'fuzzy') fuzzy++;
    else unverified++;
  }

  const verifiedRate = total === 0 ? 100 : Math.round(((exact + fuzzy) / total) * 100);
  return { total, exact, fuzzy, unverified, verifiedRate };
}

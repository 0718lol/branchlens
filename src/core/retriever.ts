import type { SourceDocument } from './types.ts';

export interface RetrievedPassage {
  sourceId: string;
  shortCode: string;
  sourceTitle: string;
  text: string;
  startOffset: number;
  endOffset: number;
  score: number;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'what', 'when', 'where', 'which', 'how',
  'why', 'can', 'will', 'about', 'into', 'than', 'then', 'their', 'there',
  'they', 'them', 'your', 'our', 'more', 'most', 'does', 'did', 'been',
]);

/**
 * Tokenizes mixed English + CJK text for client-side BM25 retrieval.
 */
export function tokenizeQuery(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9]{2,}|[\u4e00-\u9fff]/g) ?? [];
  return raw.filter((tok) => !STOPWORDS.has(tok));
}

interface IndexedPassage {
  sourceId: string;
  shortCode: string;
  sourceTitle: string;
  text: string;
  startOffset: number;
  endOffset: number;
  tokens: string[];
  termFreq: Map<string, number>;
}

/**
 * Splits a SourceDocument into sentence-aligned passages with exact character offsets.
 */
export function chunkSourceDocument(source: SourceDocument): IndexedPassage[] {
  const passages: IndexedPassage[] = [];
  const sentenceRegex = /[^.!?\n。！？]+[.!?\n。！？]?/g;
  const sentences: Array<{ text: string; start: number; end: number }> = [];

  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(source.content)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
    if (trimmed.length < (hasCjk ? 6 : 18)) continue;
    const offsetInRaw = raw.indexOf(trimmed);
    const start = match.index + offsetInRaw;
    sentences.push({
      text: trimmed,
      start,
      end: start + trimmed.length,
    });
  }

  for (const s of sentences) {
    const tokens = tokenizeQuery(`${source.title} ${source.tags.join(' ')} ${s.text}`);
    const termFreq = new Map<string, number>();
    for (const t of tokens) {
      termFreq.set(t, (termFreq.get(t) ?? 0) + 1);
    }
    passages.push({
      sourceId: source.id,
      shortCode: source.shortCode,
      sourceTitle: source.title,
      text: s.text,
      startOffset: s.start,
      endOffset: s.end,
      tokens,
      termFreq,
    });
  }

  return passages;
}

/**
 * Client-side BM25 retriever across all loaded workspace SourceDocuments.
 * Guarantees verbatim quotes with exact offsets for both Demo Mode and RAG prompting.
 */
export function retrievePassages(
  query: string,
  sources: SourceDocument[],
  topK = 4,
): RetrievedPassage[] {
  const allPassages = sources.flatMap(chunkSourceDocument);
  if (allPassages.length === 0) return [];

  const queryTokens = tokenizeQuery(query);
  if (queryTokens.length === 0) {
    // Fallback: return leading high-signal passages across distinct sources
    const seen = new Set<string>();
    const fallback: RetrievedPassage[] = [];
    for (const p of allPassages) {
      if (!seen.has(p.sourceId)) {
        seen.add(p.sourceId);
        fallback.push({
          sourceId: p.sourceId,
          shortCode: p.shortCode,
          sourceTitle: p.sourceTitle,
          text: p.text,
          startOffset: p.startOffset,
          endOffset: p.endOffset,
          score: 0.5,
        });
      }
      if (fallback.length >= topK) break;
    }
    return fallback;
  }

  const N = allPassages.length;
  const avgLen =
    allPassages.reduce((acc, p) => acc + p.tokens.length, 0) / Math.max(1, N);

  const docFreq = new Map<string, number>();
  const uniqueQueryTokens = Array.from(new Set(queryTokens));
  for (const term of uniqueQueryTokens) {
    let df = 0;
    for (const p of allPassages) {
      if (p.termFreq.has(term)) df++;
    }
    docFreq.set(term, df);
  }

  const k1 = 1.5;
  const b = 0.75;

  const scored: RetrievedPassage[] = allPassages.map((p) => {
    let score = 0;
    const docLen = Math.max(1, p.tokens.length);

    for (const term of uniqueQueryTokens) {
      const tf = p.termFreq.get(term) ?? 0;
      if (tf === 0) continue;
      const df = docFreq.get(term) ?? 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const denom = tf + k1 * (1 - b + b * (docLen / avgLen));
      score += idf * ((tf * (k1 + 1)) / denom);
    }

    return {
      sourceId: p.sourceId,
      shortCode: p.shortCode,
      sourceTitle: p.sourceTitle,
      text: p.text,
      startOffset: p.startOffset,
      endOffset: p.endOffset,
      score: Number(score.toFixed(4)),
    };
  });

  scored.sort((a, bScore) => bScore.score - a.score);

  // Encourage diversity across sources while preserving relevance
  const picked: RetrievedPassage[] = [];
  const perSourceCount = new Map<string, number>();
  for (const item of scored) {
    if (picked.length >= topK) break;
    const count = perSourceCount.get(item.sourceId) ?? 0;
    if (count >= 2 && scored.some((other) => other.score > 0 && !perSourceCount.has(other.sourceId))) {
      continue;
    }
    picked.push(item);
    perSourceCount.set(item.sourceId, count + 1);
  }

  // Fill if diversity pass skipped too aggressively
  if (picked.length < topK) {
    for (const item of scored) {
      if (picked.length >= topK) break;
      if (!picked.includes(item)) picked.push(item);
    }
  }

  return picked;
}

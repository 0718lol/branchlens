import { describe, expect, it } from 'vitest';
import { retrievePassages, tokenizeQuery } from './retriever.ts';
import type { SourceDocument } from './types.ts';

const CORPUS: SourceDocument[] = [
  {
    id: 'src-rag',
    shortCode: 'S1',
    title: 'Hybrid Retrieval',
    author: 'Patel',
    tags: ['BM25', 'RRF'],
    addedAt: '2026-01-01T00:00:00Z',
    content:
      'Reciprocal Rank Fusion combines BM25 lexical scoring with dense vector search. Cross-encoder rerankers add 48ms median latency while filtering out noisy chunks.',
  },
  {
    id: 'src-local',
    shortCode: 'S2',
    title: 'Local-First Privacy',
    author: 'Nakamura',
    tags: ['IndexedDB', 'Ollama'],
    addedAt: '2026-01-01T00:00:00Z',
    content:
      'Storing research graphs locally in IndexedDB keeps proprietary specifications private. 本地优先架构保障企业数据安全。',
  },
];

describe('Client-Side BM25 Retriever', () => {
  it('tokenizes both English words and CJK characters while filtering stopwords', () => {
    const tokens = tokenizeQuery('The BM25 reranker and 本地优先');
    expect(tokens).toContain('bm25');
    expect(tokens).toContain('reranker');
    expect(tokens).toContain('本');
    expect(tokens).toContain('地');
    expect(tokens).not.toContain('the');
    expect(tokens).not.toContain('and');
  });

  it('retrieves the most relevant verbatim passage with exact source offsets', () => {
    const results = retrievePassages('reranker latency 48ms', CORPUS, 2);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].sourceId).toBe('src-rag');
    expect(results[0].text).toContain('48ms');
    const originalSlice = CORPUS[0].content.slice(
      results[0].startOffset,
      results[0].endOffset,
    );
    expect(originalSlice).toBe(results[0].text);
  });

  it('supports Chinese queries against mixed-language source corpora', () => {
    const results = retrievePassages('本地优先 数据安全', CORPUS, 1);
    expect(results).toHaveLength(1);
    expect(results[0].sourceId).toBe('src-local');
    expect(results[0].text).toContain('本地优先');
  });
});

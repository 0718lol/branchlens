import { describe, expect, it } from 'vitest';
import {
  computeVerificationStats,
  parseStructuredResponse,
  verifyCitation,
} from './citations.ts';
import type { SourceDocument } from './types.ts';

const SOURCES: SourceDocument[] = [
  {
    id: 'src-1',
    shortCode: 'S1',
    title: 'KV Cache Paper',
    author: 'Chen et al.',
    tags: ['KV'],
    addedAt: '2026-01-01T00:00:00Z',
    content:
      'Prompt prefix caching cuts repeated input token bills by up to 75% when immutable. Multi-hop synthesis accuracy dropped from 89.2% to 68.7% under heavy distraction.',
  },
];

describe('Deterministic Citation Provenance Engine', () => {
  it('verifies an exact verbatim substring with accurate character offsets', () => {
    const quote = 'Prompt prefix caching cuts repeated input token bills by up to 75% when immutable.';
    const result = verifyCitation({ sourceId: 'S1', quote, claim: '75% savings' }, SOURCES);

    expect(result.status).toBe('exact');
    expect(result.score).toBe(1);
    expect(result.sourceId).toBe('src-1');
    expect(SOURCES[0].content.slice(result.startOffset, result.endOffset)).toBe(quote);
  });

  it('recovers normalized whitespace/case differences as fuzzy match with exact original offsets', () => {
    const quote = 'prompt   prefix caching cuts repeated   input token bills by up to 75%';
    const result = verifyCitation({ sourceId: 'src-1', quote, claim: 'whitespace diff' }, SOURCES);

    expect(result.status).toBe('fuzzy');
    expect(result.score).toBeGreaterThanOrEqual(0.9);
    expect(SOURCES[0].content.slice(result.startOffset, result.endOffset)).toBe(
      'Prompt prefix caching cuts repeated input token bills by up to 75%',
    );
  });

  it('matches slightly paraphrased sentence via token Jaccard similarity', () => {
    const quote =
      'Multi-hop synthesis accuracy dropped from 89.2% to 68.7% with distraction.';
    const result = verifyCitation({ sourceId: 'S1', quote, claim: 'accuracy drop' }, SOURCES);

    expect(result.status).toBe('fuzzy');
    expect(result.startOffset).toBeGreaterThanOrEqual(0);
    expect(result.endOffset).toBeGreaterThan(result.startOffset);
  });

  it('flags fabricated quotes as unverified with -1 offsets', () => {
    const quote = 'Quantum hyper-attention increases throughput by 9000x with zero memory.';
    const result = verifyCitation({ sourceId: 'S1', quote, claim: 'hallucination' }, SOURCES);

    expect(result.status).toBe('unverified');
    expect(result.startOffset).toBe(-1);
    expect(result.endOffset).toBe(-1);
  });

  it('parses trailing ```citations JSON block and strips it cleanly from answer text', () => {
    const raw = `Here is the answer [S1].\n\n\`\`\`citations\n[{"sourceId":"S1","claim":"savings","quote":"up to 75%"}]\n\`\`\``;
    const parsed = parseStructuredResponse(raw);

    expect(parsed.answer).toBe('Here is the answer [S1].');
    expect(parsed.rawCitations).toHaveLength(1);
    expect(parsed.rawCitations[0].sourceId).toBe('S1');
    expect(parsed.rawCitations[0].quote).toBe('up to 75%');
  });

  it('computes accurate verification statistics', () => {
    const exact = verifyCitation(
      { sourceId: 'S1', quote: 'cuts repeated input token bills by up to 75%', claim: 'c1' },
      SOURCES,
    );
    const fake = verifyCitation(
      { sourceId: 'S1', quote: 'completely made up statement about mars', claim: 'c2' },
      SOURCES,
    );
    const stats = computeVerificationStats([exact, fake]);

    expect(stats.total).toBe(2);
    expect(stats.exact).toBe(1);
    expect(stats.unverified).toBe(1);
    expect(stats.verifiedRate).toBe(50);
  });
});

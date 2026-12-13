import { describe, expect, it } from 'vitest';
import { generateResearchNode, parseSseDeltaLine } from './llmClient.ts';
import { DEFAULT_LLM_SETTINGS } from './storage.ts';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';

describe('LLM Streaming & Local BM25 Demo Engine', () => {
  it('parses valid OpenAI-compatible SSE delta lines and [DONE] markers', () => {
    expect(
      parseSseDeltaLine('data: {"choices":[{"delta":{"content":"Hello "}}]}'),
    ).toEqual({ content: 'Hello ' });
    expect(parseSseDeltaLine('data: [DONE]')).toEqual({ done: true });
    expect(parseSseDeltaLine(': keep-alive')).toEqual({});
    expect(parseSseDeltaLine('data: {bad json')).toEqual({});
  });

  it('streams local BM25 synthesis with exact verified citations in demo mode', async () => {
    const ws = createDemoWorkspace();
    const streamedChunks: string[] = [];

    const result = await generateResearchNode({
      prompt: 'How much does prompt prefix caching reduce input token costs?',
      kind: 'branch',
      lineage: [ws.nodes[0]],
      sources: ws.sources,
      settings: { ...DEFAULT_LLM_SETTINGS, mode: 'demo' },
      onToken: (text) => streamedChunks.push(text),
    });

    expect(streamedChunks.length).toBeGreaterThan(1);
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.citations.every((c) => c.status === 'exact')).toBe(true);
  });
});

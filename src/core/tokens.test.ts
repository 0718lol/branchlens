import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';
import { computeContextSavings, estimateTokens } from './tokens.ts';

describe('Token Budget & DAG Context Savings Estimator', () => {
  it('estimates tokens for both English and CJK text sensibly', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('Prompt prefix caching cuts token bills by 75%')).toBeGreaterThan(7);
    expect(estimateTokens('本地优先的多分支研究画布')).toBeGreaterThan(8);
  });

  it('quantifies concrete token savings and excluded sibling branches on a branch node', () => {
    const ws = createDemoWorkspace();
    const report = computeContextSavings('node-branch-kv', ws.nodes);

    expect(report.lineageNodes.map((n) => n.id)).toEqual(['node-root', 'node-branch-kv']);
    expect(report.excludedNodes.length).toBeGreaterThanOrEqual(2);
    expect(report.isolatedTokens).toBeLessThan(report.linearTokens);
    expect(report.savedPercent).toBeGreaterThan(30);
  });
});

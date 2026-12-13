import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';
import { compareBranches } from './compare.ts';

describe('Side-by-Side Branch Comparison Matrix', () => {
  it('computes metrics and distinguishes shared vs. unique evidence sources', () => {
    const ws = createDemoWorkspace();
    const branchA = ws.nodes.find((n) => n.id === 'node-branch-kv')!;
    const branchB = ws.nodes.find((n) => n.id === 'node-branch-rag')!;

    const report = compareBranches(branchA, branchB, ws.nodes, ws.sources);

    expect(report.left.verifiedRate).toBe(100);
    expect(report.right.verifiedRate).toBe(100);
    expect(report.leftOnlySourceCount).toBe(1);
    expect(report.rightOnlySourceCount).toBe(1);
    expect(report.sharedSourceCount).toBe(0);
    expect(report.sourceRows).toHaveLength(2);
  });

  it('detects shared sources between root and child branch', () => {
    const ws = createDemoWorkspace();
    const root = ws.nodes.find((n) => n.id === 'node-root')!;
    const branchA = ws.nodes.find((n) => n.id === 'node-branch-kv')!;

    const report = compareBranches(root, branchA, ws.nodes, ws.sources);
    expect(report.sharedSourceCount).toBe(1);
    expect(report.sourceRows[0].overlap).toBe('shared');
  });
});

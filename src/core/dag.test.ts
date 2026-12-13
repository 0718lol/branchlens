import { describe, expect, it } from 'vitest';
import {
  computeDagLayout,
  getAncestryLineage,
  getNextBranchPosition,
  wouldCreateCycle,
} from './dag.ts';
import type { ResearchNode } from './types.ts';

function makeNode(id: string, parentIds: string[]): ResearchNode {
  return {
    id,
    kind: parentIds.length === 0 ? 'root' : parentIds.length > 1 ? 'synthesis' : 'branch',
    title: id,
    prompt: `Prompt for ${id}`,
    answer: `Answer for ${id}`,
    parentIds,
    citations: [],
    model: 'test-model',
    status: 'idle',
    createdAt: '2026-01-01T00:00:00Z',
    position: { x: 0, y: 0 },
  };
}

describe('DAG Context Isolation & Layout Engine', () => {
  const nodes: ResearchNode[] = [
    makeNode('root', []),
    makeNode('branch-a', ['root']),
    makeNode('branch-b', ['root']),
    makeNode('leaf-a1', ['branch-a']),
    makeNode('synthesis', ['leaf-a1', 'branch-b']),
  ];

  it('isolates ancestor lineage strictly without leaking sibling branches', () => {
    const lineage = getAncestryLineage(['leaf-a1'], nodes);
    const ids = lineage.map((n) => n.id);
    expect(ids).toEqual(['root', 'branch-a', 'leaf-a1']);
    expect(ids).not.toContain('branch-b');
  });

  it('merges multi-parent ancestors in topological order without duplicates', () => {
    const lineage = getAncestryLineage(['synthesis'], nodes);
    const ids = lineage.map((n) => n.id);
    expect(ids[0]).toBe('root');
    expect(ids[ids.length - 1]).toBe('synthesis');
    expect(new Set(ids).size).toBe(5);
  });

  it('detects potential cycles safely', () => {
    expect(wouldCreateCycle(['leaf-a1'], 'root', nodes)).toBe(true);
    expect(wouldCreateCycle(['branch-b'], 'branch-a', nodes)).toBe(false);
  });

  it('assigns layered non-overlapping coordinates in computeDagLayout', () => {
    const laidOut = computeDagLayout(nodes);
    const byId = new Map(laidOut.map((n) => [n.id, n]));

    expect(byId.get('root')!.position.y).toBe(0);
    expect(byId.get('branch-a')!.position.y).toBe(byId.get('branch-b')!.position.y);
    expect(byId.get('branch-a')!.position.x).not.toBe(byId.get('branch-b')!.position.x);
    expect(byId.get('synthesis')!.position.y).toBeGreaterThan(
      byId.get('leaf-a1')!.position.y,
    );
  });

  it('places newly spawned sibling branches without overlapping existing siblings', () => {
    const laidOut = computeDagLayout(nodes);
    const nextPos = getNextBranchPosition(['root'], laidOut);
    const siblings = laidOut.filter((n) => n.parentIds.includes('root'));
    for (const sib of siblings) {
      expect(Math.abs(nextPos.x - sib.position.x)).toBeGreaterThanOrEqual(360);
    }
  });
});

import type { ResearchNode } from './types.ts';

export const NODE_WIDTH = 360;
export const NODE_GAP_X = 96;
export const NODE_GAP_Y = 500;

/**
 * Returns the isolated ancestor lineage for a node (or set of parent nodes)
 * in topological order (roots first). Sibling branches are strictly excluded,
 * preventing cross-branch context pollution.
 */
export function getAncestryLineage(
  targetNodeIds: string[],
  allNodes: ResearchNode[],
): ResearchNode[] {
  const byId = new Map(allNodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  const ordered: ResearchNode[] = [];

  function dfs(id: string) {
    if (visited.has(id)) return;
    visited.add(id);
    const node = byId.get(id);
    if (!node) return;
    for (const parentId of node.parentIds) {
      dfs(parentId);
    }
    ordered.push(node);
  }

  for (const id of targetNodeIds) {
    dfs(id);
  }

  return ordered;
}

/**
 * Guard ensuring adding edges `parentIds -> childId` cannot introduce a cycle.
 */
export function wouldCreateCycle(
  parentIds: string[],
  childId: string,
  allNodes: ResearchNode[],
): boolean {
  if (parentIds.includes(childId)) return true;
  const ancestors = getAncestryLineage(parentIds, allNodes);
  return ancestors.some((node) => node.id === childId);
}

/**
 * Returns all nodes in deterministic topological order (roots first, then children).
 */
export function topologicalSortNodes(nodes: ResearchNode[]): ResearchNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  const result: ResearchNode[] = [];

  function visit(id: string) {
    if (visited.has(id)) return;
    visited.add(id);
    const node = byId.get(id);
    if (!node) return;
    for (const pid of node.parentIds) {
      visit(pid);
    }
    result.push(node);
  }

  for (const node of nodes) {
    visit(node.id);
  }

  return result;
}

/**
 * Computes a clean layered DAG layout with centered rows and zero overlap.
 */
export function computeDagLayout(nodes: ResearchNode[]): ResearchNode[] {
  if (nodes.length === 0) return [];

  const sorted = topologicalSortNodes(nodes);
  const depthById = new Map<string, number>();

  for (const node of sorted) {
    if (node.parentIds.length === 0) {
      depthById.set(node.id, 0);
    } else {
      let maxParentDepth = 0;
      for (const pid of node.parentIds) {
        maxParentDepth = Math.max(maxParentDepth, depthById.get(pid) ?? 0);
      }
      depthById.set(node.id, maxParentDepth + 1);
    }
  }

  const layers = new Map<number, ResearchNode[]>();
  for (const node of sorted) {
    const depth = depthById.get(node.id) ?? 0;
    const list = layers.get(depth) ?? [];
    list.push(node);
    layers.set(depth, list);
  }

  // Order nodes within each layer by average parent x-position to minimize edge crossings
  const xPosById = new Map<string, number>();
  const maxDepth = Math.max(...Array.from(layers.keys()));

  for (let depth = 0; depth <= maxDepth; depth++) {
    const layerNodes = layers.get(depth) ?? [];
    if (depth > 0) {
      layerNodes.sort((a, b) => {
        const avgA =
          a.parentIds.reduce((sum, pid) => sum + (xPosById.get(pid) ?? 0), 0) /
          Math.max(1, a.parentIds.length);
        const avgB =
          b.parentIds.reduce((sum, pid) => sum + (xPosById.get(pid) ?? 0), 0) /
          Math.max(1, b.parentIds.length);
        return avgA - avgB;
      });
    }

    const totalWidth =
      layerNodes.length * NODE_WIDTH + Math.max(0, layerNodes.length - 1) * NODE_GAP_X;
    const startX = -totalWidth / 2;

    layerNodes.forEach((node, idx) => {
      const x = Math.round(startX + idx * (NODE_WIDTH + NODE_GAP_X));
      xPosById.set(node.id, x);
    });
  }

  return nodes.map((node) => {
    const depth = depthById.get(node.id) ?? 0;
    return {
      ...node,
      position: {
        x: xPosById.get(node.id) ?? node.position.x,
        y: depth * NODE_GAP_Y,
      },
    };
  });
}

/**
 * Calculates a non-overlapping initial canvas position for a newly branched or synthesized node.
 */
export function getNextBranchPosition(
  parentIds: string[],
  existingNodes: ResearchNode[],
): { x: number; y: number } {
  if (parentIds.length === 0) {
    const rootCount = existingNodes.filter((n) => n.parentIds.length === 0).length;
    return {
      x: rootCount * (NODE_WIDTH + NODE_GAP_X),
      y: 0,
    };
  }

  const parents = existingNodes.filter((n) => parentIds.includes(n.id));
  if (parents.length === 0) return { x: 0, y: NODE_GAP_Y };

  const avgX = parents.reduce((sum, p) => sum + p.position.x, 0) / parents.length;
  const maxY = Math.max(...parents.map((p) => p.position.y));
  const targetY = maxY + NODE_GAP_Y;

  // Offset horizontally if sibling nodes already occupy the target row
  const sameRowNodes = existingNodes.filter(
    (n) => Math.abs(n.position.y - targetY) < 120,
  );

  let candidateX = Math.round(avgX);
  let step = 1;
  while (sameRowNodes.some((n) => Math.abs(n.position.x - candidateX) < NODE_WIDTH + 28)) {
    const direction = step % 2 === 1 ? 1 : -1;
    const multiplier = Math.ceil(step / 2);
    candidateX = Math.round(avgX + direction * multiplier * (NODE_WIDTH + NODE_GAP_X));
    step++;
  }

  return { x: candidateX, y: targetY };
}

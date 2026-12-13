import { computeVerificationStats } from './citations.ts';
import { computeContextSavings, estimateNodeTokens } from './tokens.ts';
import type { Citation, ResearchNode, SourceDocument } from './types.ts';

export interface BranchMetricSummary {
  node: ResearchNode;
  tokens: number;
  savedPercent: number;
  citationCount: number;
  verifiedRate: number;
  exactCount: number;
}

export interface SourceComparisonRow {
  sourceId: string;
  shortCode: string;
  title: string;
  leftCitations: Citation[];
  rightCitations: Citation[];
  overlap: 'shared' | 'left-only' | 'right-only';
}

export interface BranchComparisonReport {
  left: BranchMetricSummary;
  right: BranchMetricSummary;
  sharedSourceCount: number;
  leftOnlySourceCount: number;
  rightOnlySourceCount: number;
  sourceRows: SourceComparisonRow[];
}

function summarizeBranch(node: ResearchNode, allNodes: ResearchNode[]): BranchMetricSummary {
  const stats = computeVerificationStats(node.citations);
  const savings = computeContextSavings(node.id, allNodes);
  return {
    node,
    tokens: estimateNodeTokens(node),
    savedPercent: savings.savedPercent,
    citationCount: stats.total,
    verifiedRate: stats.verifiedRate,
    exactCount: stats.exact,
  };
}

/**
 * Builds a structured side-by-side comparison matrix between any two research branches,
 * surfacing shared consensus sources vs. unique blind-spot evidence.
 */
export function compareBranches(
  leftNode: ResearchNode,
  rightNode: ResearchNode,
  allNodes: ResearchNode[],
  sources: SourceDocument[],
): BranchComparisonReport {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const involvedSourceIds = new Set<string>();
  for (const c of leftNode.citations) involvedSourceIds.add(c.sourceId);
  for (const c of rightNode.citations) involvedSourceIds.add(c.sourceId);

  const sourceRows: SourceComparisonRow[] = [];
  let sharedSourceCount = 0;
  let leftOnlySourceCount = 0;
  let rightOnlySourceCount = 0;

  for (const sourceId of involvedSourceIds) {
    const leftCitations = leftNode.citations.filter((c) => c.sourceId === sourceId);
    const rightCitations = rightNode.citations.filter((c) => c.sourceId === sourceId);
    const overlap: SourceComparisonRow['overlap'] =
      leftCitations.length > 0 && rightCitations.length > 0
        ? 'shared'
        : leftCitations.length > 0
          ? 'left-only'
          : 'right-only';

    if (overlap === 'shared') sharedSourceCount++;
    else if (overlap === 'left-only') leftOnlySourceCount++;
    else rightOnlySourceCount++;

    const src = sourceById.get(sourceId);
    sourceRows.push({
      sourceId,
      shortCode: src?.shortCode ?? leftCitations[0]?.label ?? rightCitations[0]?.label ?? '?',
      title: src?.title ?? sourceId,
      leftCitations,
      rightCitations,
      overlap,
    });
  }

  // Sort shared sources first, then left-only, then right-only
  const order = { shared: 0, 'left-only': 1, 'right-only': 2 };
  sourceRows.sort((a, b) => order[a.overlap] - order[b.overlap]);

  return {
    left: summarizeBranch(leftNode, allNodes),
    right: summarizeBranch(rightNode, allNodes),
    sharedSourceCount,
    leftOnlySourceCount,
    rightOnlySourceCount,
    sourceRows,
  };
}

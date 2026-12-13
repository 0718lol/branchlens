import { getAncestryLineage } from './dag.ts';
import type { ResearchNode } from './types.ts';

/**
 * Fast, deterministic client-side token estimator calibrated for mixed EN/CJK text.
 * English words ~1.3 tokens/word; CJK characters ~1.1 tokens/char.
 */
export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const cjkChars = (trimmed.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []).length;
  const nonCjk = trimmed.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ');
  const words = nonCjk.split(/\s+/).filter(Boolean).length;

  return Math.max(1, Math.round(words * 1.32 + cjkChars * 1.1));
}

export function estimateNodeTokens(node: ResearchNode): number {
  return estimateTokens(`${node.title}\n${node.prompt}\n${node.answer}`);
}

export interface ContextSavingsReport {
  lineageNodes: ResearchNode[];
  excludedNodes: ResearchNode[];
  isolatedTokens: number;
  linearTokens: number;
  savedTokens: number;
  savedPercent: number;
}

/**
 * Quantifies how much context bloat and sibling pollution DAG isolation eliminates
 * compared to a linear chat thread containing the same workspace nodes.
 */
export function computeContextSavings(
  nodeId: string,
  allNodes: ResearchNode[],
): ContextSavingsReport {
  const lineageNodes = getAncestryLineage([nodeId], allNodes);
  const lineageSet = new Set(lineageNodes.map((n) => n.id));
  const excludedNodes = allNodes.filter((n) => !lineageSet.has(n.id));

  const isolatedTokens = lineageNodes.reduce((sum, n) => sum + estimateNodeTokens(n), 0);
  const linearTokens = allNodes.reduce((sum, n) => sum + estimateNodeTokens(n), 0);
  const savedTokens = Math.max(0, linearTokens - isolatedTokens);
  const savedPercent =
    linearTokens === 0 ? 0 : Math.round((savedTokens / linearTokens) * 100);

  return {
    lineageNodes,
    excludedNodes,
    isolatedTokens,
    linearTokens,
    savedTokens,
    savedPercent,
  };
}

import { memo, useMemo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Layers,
  Loader2,
  Maximize2,
  ShieldAlert,
  Sparkles,
  Split,
  Square,
  Trash2,
} from 'lucide-react';
import { computeContextSavings } from '../core/tokens.ts';
import type { Citation, NodeKind, ResearchNode } from '../core/types.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { SafeMarkdownText } from './SafeMarkdownText.tsx';

export interface ResearchFlowNodeData extends Record<string, unknown> {
  researchNode: ResearchNode;
  isSelectedForMerge: boolean;
  onRequestBranch: (parentId: string, kind: 'branch' | 'critique') => void;
  onRequestParallelFork: (parentId: string) => void;
}

export type ResearchFlowNode = Node<ResearchFlowNodeData, 'research'>;

const KIND_STYLES: Record<
  NodeKind,
  {
    label: string;
    accentBar: string;
    badgeBg: string;
    icon: typeof GitBranch;
  }
> = {
  root: {
    label: 'Root Inquiry',
    accentBar: 'bg-indigo-500',
    badgeBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
    icon: Sparkles,
  },
  branch: {
    label: 'Branch',
    accentBar: 'bg-sky-500',
    badgeBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
    icon: GitBranch,
  },
  critique: {
    label: 'Critique',
    accentBar: 'bg-amber-500',
    badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    icon: ShieldAlert,
  },
  synthesis: {
    label: 'Synthesis',
    accentBar: 'bg-emerald-500',
    badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    icon: Layers,
  },
};

function CitationPill({
  citation,
  nodeId,
  activeCitationId,
}: {
  citation: Citation;
  nodeId: string;
  activeCitationId: string | undefined;
}) {
  const inspectCitation = useResearchStore((s) => s.inspectCitation);
  const isActive = activeCitationId === citation.id;

  const statusConfig =
    citation.status === 'exact'
      ? {
          icon: CheckCircle2,
          color:
            'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20',
          label: 'Exact',
        }
      : citation.status === 'fuzzy'
        ? {
            icon: AlertTriangle,
            color:
              'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20',
            label: 'Fuzzy',
          }
        : {
            icon: AlertTriangle,
            color:
              'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20',
            label: 'Unverified',
          };

  const StatusIcon = statusConfig.icon;

  return (
    <button
      type="button"
      title={`Inspect ${citation.label} (${statusConfig.label}): "${citation.quote}"`}
      onClick={(e) => {
        e.stopPropagation();
        inspectCitation({
          sourceId: citation.sourceId,
          citationId: citation.id,
          startOffset: citation.startOffset,
          endOffset: citation.endOffset,
          quote: citation.quote,
          status: citation.status,
          fromNodeId: nodeId,
        });
      }}
      className={`nodrag nopan inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${statusConfig.color} ${
        isActive ? 'ring-2 ring-indigo-500 ring-offset-1 ring-offset-[var(--bg-surface)]' : ''
      }`}
    >
      <StatusIcon className="h-3 w-3 shrink-0" />
      <span className="font-mono font-semibold">{citation.label}</span>
      <span className="opacity-75">· {statusConfig.label}</span>
    </button>
  );
}

export const ResearchNodeCard = memo(function ResearchNodeCard({
  data,
}: NodeProps<ResearchFlowNode>) {
  const { researchNode, isSelectedForMerge, onRequestBranch, onRequestParallelFork } = data;
  const toggleNodeSelection = useResearchStore((s) => s.toggleNodeSelection);
  const cancelGeneration = useResearchStore((s) => s.cancelGeneration);
  const deleteNode = useResearchStore((s) => s.deleteNode);
  const openNodeReader = useResearchStore((s) => s.openNodeReader);
  const allNodes = useResearchStore((s) => s.workspace.nodes);
  const activeCitationId = useResearchStore((s) => s.activeHighlight?.citationId);

  const savings = useMemo(
    () =>
      researchNode.parentIds.length > 0
        ? computeContextSavings(researchNode.id, allNodes)
        : null,
    [researchNode.id, researchNode.parentIds.length, allNodes],
  );

  const style = KIND_STYLES[researchNode.kind];
  const KindIcon = style.icon;

  return (
    <div
      onClick={(e) => {
        toggleNodeSelection(researchNode.id, e.metaKey || e.ctrlKey || e.shiftKey);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        openNodeReader(researchNode.id);
      }}
      className={`group relative w-[360px] overflow-hidden rounded-2xl border bg-[var(--bg-surface)] shadow-md transition-shadow ${
        isSelectedForMerge
          ? 'border-indigo-500 shadow-indigo-500/20 ring-2 ring-indigo-500/40'
          : 'border-[var(--border-subtle)] hover:border-indigo-400/60 hover:shadow-lg'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--bg-surface)] !bg-indigo-500"
      />

      {/* Top Accent Bar */}
      <div className={`h-1 w-full ${style.accentBar}`} />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${style.badgeBg}`}
            >
              <KindIcon className="h-3 w-3" />
              {style.label}
            </span>
            {savings && savings.savedPercent > 0 && (
              <span
                title={`DAG isolation saved ${savings.savedPercent}% context tokens (${savings.excludedNodes.length} sibling branches excluded)`}
                className="shrink-0 whitespace-nowrap rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-300"
              >
                -{savings.savedPercent}% ctx
              </span>
            )}
            <span className="min-w-0 truncate font-mono text-[10px] text-[var(--text-secondary)]">
              {researchNode.model}
            </span>
          </div>
          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)]">
            {researchNode.title}
          </h3>
        </div>

        {/* Expand Reader + Multi-select checkbox */}
        <div className="nodrag nopan mt-0.5 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Expand full reader, edit/regenerate, & inspect DAG token audit (or double-click card)"
            aria-label={`Inspect ${researchNode.title}`}
            onClick={() => openNodeReader(researchNode.id)}
            className="rounded-md p-1 text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-indigo-500"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <label
            title="Select node (hold Shift/Cmd or check box to synthesize multiple branches)"
            className="flex cursor-pointer items-center"
          >
            <input
              type="checkbox"
              checked={isSelectedForMerge}
              onChange={() => toggleNodeSelection(researchNode.id, true)}
              aria-label={`Select ${researchNode.title} for synthesis`}
              className="h-3.5 w-3.5 rounded border-[var(--border-subtle)]"
            />
          </label>
        </div>
      </div>

      {/* Prompt Banner */}
      <div className="border-b border-[var(--border-subtle)]/70 bg-[var(--bg-surface-elevated)]/60 px-3.5 py-2">
        <p className="line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">Q: </span>
          {researchNode.prompt}
        </p>
      </div>

      {/* Answer Body */}
      <div className="bl-scroll nodrag nowheel max-h-[210px] overflow-y-auto px-3.5 py-2.5">
        {researchNode.status === 'error' ? (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-300">
            <p className="font-semibold">Generation Error</p>
            <p className="mt-0.5 opacity-90">{researchNode.errorMessage}</p>
          </div>
        ) : researchNode.answer ? (
          <SafeMarkdownText text={researchNode.answer} />
        ) : (
          <div className="flex items-center gap-2 py-3 text-xs text-[var(--text-secondary)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
            <span>Retrieving sources & synthesizing...</span>
          </div>
        )}
      </div>

      {/* Citations Row */}
      {researchNode.citations.length > 0 && (
        <div className="border-t border-[var(--border-subtle)]/70 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {researchNode.citations.map((cit) => (
              <CitationPill
                key={cit.id}
                citation={cit}
                nodeId={researchNode.id}
                activeCitationId={activeCitationId}
              />
            ))}
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-3 py-2">
        {researchNode.status === 'streaming' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cancelGeneration(researchNode.id);
            }}
            className="nodrag nopan inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300"
          >
            <Square className="h-3 w-3 fill-current" />
            Stop Streaming
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestBranch(researchNode.id, 'branch');
              }}
              className="nodrag nopan inline-flex items-center gap-1 rounded-lg bg-indigo-500/12 px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-500/22 dark:text-indigo-300"
            >
              <GitBranch className="h-3 w-3" />
              Branch
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestBranch(researchNode.id, 'critique');
              }}
              className="nodrag nopan inline-flex items-center gap-1 rounded-lg bg-amber-500/12 px-2.5 py-1 text-xs font-medium text-amber-700 transition hover:bg-amber-500/22 dark:text-amber-300"
            >
              <ShieldAlert className="h-3 w-3" />
              Critique
            </button>
            <button
              type="button"
              title="Fork 2 parallel branches side-by-side (Deep Dive vs. Critique or 2 Models)"
              onClick={(e) => {
                e.stopPropagation();
                onRequestParallelFork(researchNode.id);
              }}
              className="nodrag nopan inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/22 dark:text-emerald-300"
            >
              <Split className="h-3 w-3" />
              Fork ×2
            </button>
          </div>
        )}

        <button
          type="button"
          title="Delete node"
          aria-label={`Delete ${researchNode.title}`}
          onClick={(e) => {
            e.stopPropagation();
            deleteNode(researchNode.id);
          }}
          className="nodrag nopan rounded-lg p-1.5 text-[var(--text-secondary)] opacity-60 transition hover:bg-rose-500/15 hover:text-rose-600 hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-2 !border-[var(--bg-surface)] !bg-indigo-500"
      />
    </div>
  );
});

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type NodeChange,
} from '@xyflow/react';
import { GitMerge, Info, LayoutGrid, PanelRightOpen, Sparkles, X } from 'lucide-react';
import { getAncestryLineage } from '../core/dag.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import {
  ResearchNodeCard,
  type ResearchFlowNode,
} from './ResearchNodeCard.tsx';

interface ResearchCanvasProps {
  onRequestBranch: (parentId: string, kind: 'branch' | 'critique') => void;
  onRequestParallelFork: (parentId: string) => void;
  onRequestSynthesis: (parentIds: string[]) => void;
  onOpenNewRoot: () => void;
}

const nodeTypes = {
  research: ResearchNodeCard,
};

export function ResearchCanvas({
  onRequestBranch,
  onRequestParallelFork,
  onRequestSynthesis,
  onOpenNewRoot,
}: ResearchCanvasProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const selectedNodeIds = useResearchStore((s) => s.selectedNodeIds);
  const clearSelection = useResearchStore((s) => s.clearSelection);
  const updateNodePosition = useResearchStore((s) => s.updateNodePosition);
  const tidyLayout = useResearchStore((s) => s.tidyLayout);
  const inspectorOpen = useResearchStore((s) => s.inspectorOpen);
  const activeSourceId = useResearchStore((s) => s.activeSourceId);
  const inspectSource = useResearchStore((s) => s.inspectSource);
  const [showTip, setShowTip] = useState(true);

  const activeLineageIds = useMemo(() => {
    if (selectedNodeIds.length === 0) return new Set<string>();
    const ancestors = getAncestryLineage(selectedNodeIds, workspace.nodes);
    return new Set(ancestors.map((n) => n.id));
  }, [selectedNodeIds, workspace.nodes]);

  const flowNodes: ResearchFlowNode[] = useMemo(
    () =>
      workspace.nodes.map((node) => ({
        id: node.id,
        type: 'research',
        position: node.position,
        data: {
          researchNode: node,
          isSelectedForMerge: selectedNodeIds.includes(node.id),
          onRequestBranch,
          onRequestParallelFork,
        },
      })),
    [workspace.nodes, selectedNodeIds, onRequestBranch, onRequestParallelFork],
  );

  const flowEdges: Edge[] = useMemo(() => {
    const edges: Edge[] = [];
    for (const node of workspace.nodes) {
      for (const parentId of node.parentIds) {
        const isLineageActive =
          activeLineageIds.has(node.id) && activeLineageIds.has(parentId);
        const isStreaming = node.status === 'streaming';
        edges.push({
          id: `${parentId}->${node.id}`,
          source: parentId,
          target: node.id,
          type: 'smoothstep',
          animated: isStreaming || isLineageActive,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: isLineageActive ? '#6366f1' : '#94a3b8',
          },
          style: {
            stroke: isLineageActive ? '#6366f1' : '#94a3b8',
            strokeWidth: isLineageActive ? 2.4 : 1.6,
            opacity: selectedNodeIds.length > 0 && !isLineageActive ? 0.35 : 0.9,
          },
        });
      }
    }
    return edges;
  }, [workspace.nodes, activeLineageIds, selectedNodeIds.length]);

  const [nodes, setNodes, onNodesChange] = useNodesState<ResearchFlowNode>(flowNodes);
  const [edges, setEdges] = useEdgesState<Edge>(flowEdges);

  useEffect(() => {
    setNodes(flowNodes);
  }, [flowNodes, setNodes]);

  useEffect(() => {
    setEdges(flowEdges);
  }, [flowEdges, setEdges]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<ResearchFlowNode>[]) => {
      onNodesChange(changes);
    },
    [onNodesChange],
  );

  return (
    <div className="relative h-full flex-1 bg-[var(--bg-canvas)]">
      {workspace.nodes.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center p-8 text-center">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm">
            <Sparkles className="mx-auto h-8 w-8 text-indigo-500" />
            <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
              Your Research Canvas Is Ready
            </h2>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Start a root inquiry, spawn parallel branches without sibling context pollution, and verify every claim against verbatim quotes.
            </p>
            <button
              type="button"
              onClick={onOpenNewRoot}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Create Root Inquiry
            </button>
          </div>
        </div>
      ) : (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={handleNodesChange}
          onNodeDragStop={(_event, node) => {
            updateNodePosition(node.id, {
              x: Math.round(node.position.x),
              y: Math.round(node.position.y),
            });
          }}
          onPaneClick={() => {
            if (selectedNodeIds.length > 0) clearSelection();
          }}
          fitView
          fitViewOptions={{ padding: 0.22, maxZoom: 0.92 }}
          minZoom={0.25}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#64748b44" />
          <Controls position="bottom-left" />
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={(n) => {
              const kind = (n.data as ResearchFlowNode['data'])?.researchNode?.kind;
              if (kind === 'root') return '#6366f1';
              if (kind === 'critique') return '#f59e0b';
              if (kind === 'synthesis') return '#10b981';
              return '#0ea5e9';
            }}
          />

          {/* Top-Left Dismissible Quick Tip */}
          {showTip && (
            <Panel position="top-left">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-3 py-1.5 text-[11px] text-[var(--text-secondary)] shadow-sm backdrop-blur">
                <Info className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span>
                  Click any{' '}
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                    [S1 · Exact]
                  </strong>{' '}
                  badge to verify verbatim quotes · Check 2+ cards to synthesize ·{' '}
                  <kbd className="rounded border border-[var(--border-subtle)] px-1 font-mono text-[10px]">
                    T
                  </kbd>{' '}
                  tidy
                </span>
                <button
                  type="button"
                  onClick={() => setShowTip(false)}
                  aria-label="Dismiss tip"
                  className="ml-1 rounded p-0.5 hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </Panel>
          )}

          {/* Top-Right Canvas Controls */}
          <Panel position="top-right" className="flex items-center gap-2">
            <button
              type="button"
              onClick={tidyLayout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-sm backdrop-blur transition hover:bg-[var(--bg-surface-elevated)]"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-indigo-500" />
              Tidy DAG
              <kbd className="rounded border border-[var(--border-subtle)] px-1 font-mono text-[10px] text-[var(--text-secondary)]">
                T
              </kbd>
            </button>

            {!inspectorOpen && workspace.sources.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  inspectSource(activeSourceId ?? workspace.sources[0].id)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-sm backdrop-blur transition hover:bg-[var(--bg-surface-elevated)]"
              >
                <PanelRightOpen className="h-3.5 w-3.5 text-indigo-500" />
                Source Inspector
              </button>
            )}
          </Panel>

          {/* Floating Multi-Select Synthesis Action Bar */}
          {selectedNodeIds.length >= 2 && (
            <Panel position="bottom-center">
              <div className="flex items-center gap-2 rounded-2xl border border-indigo-500/40 bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-xl backdrop-blur">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {selectedNodeIds.length} branches selected
                </span>
                <button
                  type="button"
                  onClick={() => onRequestSynthesis(selectedNodeIds)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  Synthesize Selected
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Clear selection"
                  className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </Panel>
          )}
        </ReactFlow>
      )}
    </div>
  );
}

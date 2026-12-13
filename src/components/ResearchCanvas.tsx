import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeChange,
} from '@xyflow/react';
import {
  GitMerge,
  Info,
  LayoutGrid,
  Loader2,
  PanelRightOpen,
  Redo2,
  Scale,
  Sparkles,
  Square,
  Undo2,
  X,
} from 'lucide-react';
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
  onRequestCompare: (pair: [string, string]) => void;
  onOpenNewRoot: () => void;
}

const nodeTypes = {
  research: ResearchNodeCard,
};

function ResearchCanvasInner({
  onRequestBranch,
  onRequestParallelFork,
  onRequestSynthesis,
  onRequestCompare,
  onOpenNewRoot,
}: ResearchCanvasProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const selectedNodeIds = useResearchStore((s) => s.selectedNodeIds);
  const clearSelection = useResearchStore((s) => s.clearSelection);
  const updateNodePosition = useResearchStore((s) => s.updateNodePosition);
  const connectNodes = useResearchStore((s) => s.connectNodes);
  const tidyLayout = useResearchStore((s) => s.tidyLayout);
  const inspectorOpen = useResearchStore((s) => s.inspectorOpen);
  const activeSourceId = useResearchStore((s) => s.activeSourceId);
  const inspectSource = useResearchStore((s) => s.inspectSource);
  const focusNodeRequest = useResearchStore((s) => s.focusNodeRequest);
  const canUndo = useResearchStore((s) => s.past.length > 0);
  const canRedo = useResearchStore((s) => s.future.length > 0);
  const undo = useResearchStore((s) => s.undo);
  const redo = useResearchStore((s) => s.redo);
  const autoResearchStatus = useResearchStore((s) => s.autoResearchStatus);
  const stopAutoResearch = useResearchStore((s) => s.stopAutoResearch);

  const { fitView } = useReactFlow();
  const [showTip, setShowTip] = useState(true);

  // Smooth camera jump when triggered by Cmd+K Command Palette or Source Inspector backlinks
  useEffect(() => {
    if (!focusNodeRequest) return;
    const timer = setTimeout(() => {
      void fitView({
        nodes: [{ id: focusNodeRequest.nodeId }],
        duration: 420,
        padding: 0.45,
        maxZoom: 1.05,
      });
    }, 40);
    return () => clearTimeout(timer);
  }, [focusNodeRequest, fitView]);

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

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target) {
        connectNodes(connection.source, connection.target);
      }
    },
    [connectNodes],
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
              Import a PDF, arXiv paper, or web article on the left, then start a root inquiry or highlight any quote to branch.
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
          onConnect={handleConnect}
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
          fitViewOptions={{ padding: 0.14, maxZoom: 0.95 }}
          minZoom={0.22}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#64748b44" />
          <Controls position="bottom-left" />
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            maskColor="rgba(15, 23, 42, 0.55)"
            style={{ width: 156, height: 104 }}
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
                  Double-click any card for full reader &amp; token audit · Drag handles to link branches ·{' '}
                  <kbd className="rounded border border-[var(--border-subtle)] px-1 font-mono text-[10px]">
                    ⌘K
                  </kbd>{' '}
                  palette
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
          <Panel position="top-right" className="flex items-center gap-1.5">
            <div className="inline-flex overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 shadow-sm backdrop-blur">
              <button
                type="button"
                disabled={!canUndo}
                onClick={undo}
                title="Undo (Cmd+Z)"
                aria-label="Undo"
                className="p-1.5 text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={redo}
                title="Redo (Cmd+Shift+Z)"
                aria-label="Redo"
                className="border-l border-[var(--border-subtle)] p-1.5 text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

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

          {/* Top-Center Live Auto-Research Agent HUD */}
          {autoResearchStatus?.running && (
            <Panel position="top-center">
              <div className="flex items-center gap-2.5 rounded-2xl border border-indigo-500/50 bg-[var(--bg-surface)]/95 px-4 py-2 text-xs font-medium text-[var(--text-primary)] shadow-xl backdrop-blur">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>{autoResearchStatus.label}</span>
                <button
                  type="button"
                  onClick={stopAutoResearch}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-300"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  Stop
                </button>
              </div>
            </Panel>
          )}

          {/* Floating Multi-Select Compare & Synthesis Action Bar */}
          {selectedNodeIds.length >= 2 && (
            <Panel position="bottom-center">
              <div className="flex items-center gap-2 rounded-2xl border border-indigo-500/40 bg-[var(--bg-surface)]/95 px-3.5 py-2 shadow-xl backdrop-blur">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {selectedNodeIds.length} branches selected
                </span>
                {selectedNodeIds.length === 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestCompare([selectedNodeIds[0], selectedNodeIds[1]])
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    Compare Side-by-Side
                  </button>
                )}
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

export function ResearchCanvas(props: ResearchCanvasProps) {
  return (
    <ReactFlowProvider>
      <ResearchCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

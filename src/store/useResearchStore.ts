import { create } from 'zustand';
import { planAutoResearch } from '../core/autoResearch.ts';
import {
  computeDagLayout,
  getAncestryLineage,
  getNextBranchPosition,
  wouldCreateCycle,
} from '../core/dag.ts';
import { generateResearchNode } from '../core/llmClient.ts';
import {
  loadLibraryLocal,
  loadSettingsLocal,
  saveLibraryLocal,
  saveSettingsLocal,
} from '../core/storage.ts';
import type {
  ActiveCitationHighlight,
  Citation,
  LLMSettings,
  NodeKind,
  ResearchNode,
  SourceDocument,
  Workspace,
} from '../core/types.ts';
import {
  createAgentEvalTemplate,
  createBlankWorkspace,
  createDemoWorkspace,
} from '../data/demoWorkspace.ts';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface AutoResearchStatus {
  running: boolean;
  step: 1 | 2 | 3;
  label: string;
  goal: string;
}

const MAX_HISTORY = 30;
const abortControllers = new Map<string, AbortController>();
let autoResearchController: AbortController | null = null;

function nextShortCode(sources: SourceDocument[]): string {
  let maxNum = 0;
  for (const s of sources) {
    const match = /^S(\d+)$/i.exec(s.shortCode);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `S${maxNum + 1}`;
}

function loadThemePreference(): ThemePreference {
  try {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('theme');
      if (param === 'light' || param === 'dark') return param;
    }
    const saved = localStorage.getItem('branchlens_theme_v1');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

function cloneWorkspace(ws: Workspace): Workspace {
  return structuredClone(ws);
}

export interface CreateBranchArgs {
  parentIds: string[];
  kind: NodeKind;
  title: string;
  prompt: string;
  modelOverride?: string;
  pinnedCitation?: Citation;
}

export interface CreateParallelForkArgs {
  parentIds: string[];
  prompt: string;
  leftTitle: string;
  leftKind: NodeKind;
  leftModel?: string;
  rightTitle: string;
  rightKind: NodeKind;
  rightModel?: string;
}

export interface AddSourceArgs {
  title: string;
  author: string;
  url?: string;
  tags: string[];
  content: string;
}

interface ResearchState {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  workspace: Workspace;
  hydrated: boolean;
  settings: LLMSettings;
  theme: ThemePreference;
  selectedNodeIds: string[];
  activeSourceId: string | null;
  activeHighlight: ActiveCitationHighlight | null;
  inspectorOpen: boolean;

  // Undo / Redo history per active workspace
  past: Workspace[];
  future: Workspace[];

  // UI coordination (Toasts + Node Reader + Camera Focus + Auto-Research HUD)
  toasts: ToastItem[];
  readerNodeId: string | null;
  focusNodeRequest: { nodeId: string; nonce: number } | null;
  autoResearchStatus: AutoResearchStatus | null;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemePreference) => void;
  updateSettings: (partial: Partial<LLMSettings>) => void;

  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  openNodeReader: (nodeId: string | null) => void;
  requestFocusNode: (nodeId: string) => void;

  // Workspace Library Management
  switchWorkspace: (workspaceId: string) => void;
  createNewWorkspace: (template: 'blank' | 'memory-study' | 'agent-evals', customName?: string) => void;
  renameActiveWorkspace: (name: string) => void;
  duplicateActiveWorkspace: () => void;
  deleteWorkspace: (workspaceId: string) => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Selection
  toggleNodeSelection: (nodeId: string, multi: boolean) => void;
  setSelectedNodeIds: (nodeIds: string[]) => void;
  clearSelection: () => void;

  // DAG & Node Operations
  createBranchNode: (args: CreateBranchArgs) => Promise<string>;
  createParallelFork: (args: CreateParallelForkArgs) => Promise<[string, string]>;
  runAutoResearch: (goal: string) => Promise<void>;
  stopAutoResearch: () => void;
  regenerateNode: (
    nodeId: string,
    updates: { title?: string; prompt: string; modelOverride?: string },
  ) => Promise<void>;
  updateNodeDetails: (nodeId: string, updates: { title?: string; answer?: string }) => void;
  connectNodes: (sourceId: string, targetId: string) => void;
  disconnectEdge: (sourceId: string, targetId: string) => void;
  cancelGeneration: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  updateNodePosition: (nodeId: string, position: { x: number; y: number }) => void;
  tidyLayout: () => void;

  // Sources & Provenance
  addSource: (args: AddSourceArgs) => SourceDocument;
  removeSource: (sourceId: string) => void;
  inspectCitation: (highlight: ActiveCitationHighlight) => void;
  inspectSource: (sourceId: string) => void;
  closeInspector: () => void;

  resetDemoWorkspace: () => void;
  importWorkspace: (workspace: Workspace) => void;
}

const INITIAL_DEMO = createDemoWorkspace();
const INITIAL_EVALS = createAgentEvalTemplate();

function buildInitialHighlight(ws: Workspace): ActiveCitationHighlight | null {
  for (const node of ws.nodes) {
    const exact = node.citations.find((c) => c.status === 'exact' && c.startOffset >= 0);
    if (exact) {
      return {
        sourceId: exact.sourceId,
        citationId: exact.id,
        startOffset: exact.startOffset,
        endOffset: exact.endOffset,
        quote: exact.quote,
        status: exact.status,
        fromNodeId: node.id,
      };
    }
  }
  return null;
}

const INITIAL_HIGHLIGHT = buildInitialHighlight(INITIAL_DEMO);

function syncAndPersist(
  set: (partial: Partial<ResearchState>) => void,
  get: () => ResearchState,
  nextWorkspace: Workspace,
  options: { recordUndo?: boolean } = {},
) {
  const curr = get();
  const nextWorkspaces = curr.workspaces.map((ws) =>
    ws.id === nextWorkspace.id ? nextWorkspace : ws,
  );
  const patch: Partial<ResearchState> = {
    workspace: nextWorkspace,
    workspaces: nextWorkspaces,
  };
  if (options.recordUndo) {
    patch.past = [...curr.past.slice(-(MAX_HISTORY - 1)), cloneWorkspace(curr.workspace)];
    patch.future = [];
  }
  set(patch);
  void saveLibraryLocal({
    activeWorkspaceId: nextWorkspace.id,
    workspaces: nextWorkspaces,
  });
}

export const useResearchStore = create<ResearchState>((set, get) => ({
  workspaces: [INITIAL_DEMO, INITIAL_EVALS],
  activeWorkspaceId: INITIAL_DEMO.id,
  workspace: INITIAL_DEMO,
  hydrated: false,
  settings: loadSettingsLocal(),
  theme: loadThemePreference(),
  selectedNodeIds: [],
  activeSourceId: INITIAL_HIGHLIGHT?.sourceId ?? INITIAL_DEMO.sources[0]?.id ?? null,
  activeHighlight: INITIAL_HIGHLIGHT,
  inspectorOpen: true,
  past: [],
  future: [],
  toasts: [],
  readerNodeId: null,
  focusNodeRequest: null,
  autoResearchStatus: null,

  pushToast: (message, tone = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, tone, message }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3400);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  openNodeReader: (nodeId) => set({ readerNodeId: nodeId }),

  requestFocusNode: (nodeId) =>
    set({
      selectedNodeIds: [nodeId],
      focusNodeRequest: { nodeId, nonce: Date.now() },
    }),

  hydrate: async () => {
    const saved = await loadLibraryLocal();
    if (saved && saved.workspaces.length > 0) {
      const active =
        saved.workspaces.find((w) => w.id === saved.activeWorkspaceId) ?? saved.workspaces[0];
      const highlight = buildInitialHighlight(active);
      set({
        workspaces: saved.workspaces,
        activeWorkspaceId: active.id,
        workspace: active,
        hydrated: true,
        activeSourceId: highlight?.sourceId ?? active.sources[0]?.id ?? null,
        activeHighlight: highlight,
        past: [],
        future: [],
      });
    } else {
      const initial = [createDemoWorkspace(), createAgentEvalTemplate()];
      set({
        workspaces: initial,
        activeWorkspaceId: initial[0].id,
        workspace: initial[0],
        hydrated: true,
        activeSourceId: initial[0].sources[0]?.id ?? null,
      });
      void saveLibraryLocal({
        activeWorkspaceId: initial[0].id,
        workspaces: initial,
      });
    }
  },

  setTheme: (theme) => {
    set({ theme });
    try {
      localStorage.setItem('branchlens_theme_v1', theme);
    } catch {
      // ignore
    }
  },

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    saveSettingsLocal(next);
    get().pushToast(
      next.mode === 'demo'
        ? 'Switched to Built-in Local BM25 Engine'
        : `Connected to ${next.model}`,
      'success',
    );
  },

  switchWorkspace: (workspaceId) => {
    const target = get().workspaces.find((w) => w.id === workspaceId);
    if (!target || target.id === get().activeWorkspaceId) return;
    set({
      activeWorkspaceId: target.id,
      workspace: target,
      selectedNodeIds: [],
      activeSourceId: target.sources[0]?.id ?? null,
      activeHighlight: null,
      readerNodeId: null,
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: target.id,
      workspaces: get().workspaces,
    });
    get().pushToast(`Switched workspace: ${target.name}`, 'info');
  },

  createNewWorkspace: (template, customName) => {
    const base =
      template === 'memory-study'
        ? { ...createDemoWorkspace(), id: `ws-${Date.now()}` }
        : template === 'agent-evals'
          ? { ...createAgentEvalTemplate(), id: `ws-${Date.now()}` }
          : createBlankWorkspace(customName?.trim() || 'New Research Canvas');

    if (customName?.trim()) {
      base.name = customName.trim();
    }

    const nextWorkspaces = [base, ...get().workspaces];
    set({
      workspaces: nextWorkspaces,
      activeWorkspaceId: base.id,
      workspace: base,
      selectedNodeIds: [],
      activeSourceId: base.sources[0]?.id ?? null,
      activeHighlight: null,
      readerNodeId: null,
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: base.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast(`Created workspace "${base.name}"`, 'success');
  },

  renameActiveWorkspace: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: Workspace = {
      ...get().workspace,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, next);
  },

  duplicateActiveWorkspace: () => {
    const copy = cloneWorkspace(get().workspace);
    copy.id = `ws-${Date.now()}`;
    copy.name = `${copy.name} (Copy)`;
    copy.updatedAt = new Date().toISOString();

    const nextWorkspaces = [copy, ...get().workspaces];
    set({
      workspaces: nextWorkspaces,
      activeWorkspaceId: copy.id,
      workspace: copy,
      selectedNodeIds: [],
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: copy.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast(`Duplicated as "${copy.name}"`, 'success');
  },

  deleteWorkspace: (workspaceId) => {
    const curr = get();
    if (curr.workspaces.length <= 1) {
      get().pushToast('Cannot delete the only remaining workspace.', 'warning');
      return;
    }
    const remaining = curr.workspaces.filter((w) => w.id !== workspaceId);
    const nextActive =
      curr.activeWorkspaceId === workspaceId ? remaining[0] : curr.workspace;

    set({
      workspaces: remaining,
      activeWorkspaceId: nextActive.id,
      workspace: nextActive,
      selectedNodeIds: [],
      activeSourceId: nextActive.sources[0]?.id ?? null,
      activeHighlight: null,
      readerNodeId: null,
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: nextActive.id,
      workspaces: remaining,
    });
    get().pushToast('Workspace deleted.', 'info');
  },

  undo: () => {
    const curr = get();
    if (curr.past.length === 0) return;
    const previous = curr.past[curr.past.length - 1];
    const nextPast = curr.past.slice(0, -1);
    const nextFuture = [cloneWorkspace(curr.workspace), ...curr.future.slice(0, MAX_HISTORY - 1)];
    const nextWorkspaces = curr.workspaces.map((ws) =>
      ws.id === previous.id ? previous : ws,
    );
    set({
      workspace: previous,
      workspaces: nextWorkspaces,
      past: nextPast,
      future: nextFuture,
      selectedNodeIds: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: previous.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast('Undid last canvas change', 'info');
  },

  redo: () => {
    const curr = get();
    if (curr.future.length === 0) return;
    const nextWs = curr.future[0];
    const nextFuture = curr.future.slice(1);
    const nextPast = [...curr.past.slice(-(MAX_HISTORY - 1)), cloneWorkspace(curr.workspace)];
    const nextWorkspaces = curr.workspaces.map((ws) =>
      ws.id === nextWs.id ? nextWs : ws,
    );
    set({
      workspace: nextWs,
      workspaces: nextWorkspaces,
      past: nextPast,
      future: nextFuture,
      selectedNodeIds: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: nextWs.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast('Redid canvas change', 'info');
  },

  toggleNodeSelection: (nodeId, multi) => {
    const current = get().selectedNodeIds;
    if (!multi) {
      set({ selectedNodeIds: current.length === 1 && current[0] === nodeId ? [] : [nodeId] });
      return;
    }
    if (current.includes(nodeId)) {
      set({ selectedNodeIds: current.filter((id) => id !== nodeId) });
    } else {
      set({ selectedNodeIds: [...current, nodeId] });
    }
  },

  setSelectedNodeIds: (nodeIds) => set({ selectedNodeIds: nodeIds }),
  clearSelection: () => set({ selectedNodeIds: [] }),

  createBranchNode: async ({
    parentIds,
    kind,
    title,
    prompt,
    modelOverride,
    pinnedCitation,
  }) => {
    const state = get();
    const nodeId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const position = getNextBranchPosition(parentIds, state.workspace.nodes);
    const lineage = getAncestryLineage(parentIds, state.workspace.nodes);
    const effectiveSettings = modelOverride?.trim()
      ? { ...state.settings, model: modelOverride.trim() }
      : state.settings;

    const newNode: ResearchNode = {
      id: nodeId,
      kind,
      title: title.trim() || prompt.trim().slice(0, 56),
      prompt: prompt.trim(),
      answer: '',
      parentIds,
      citations: pinnedCitation ? [pinnedCitation] : [],
      model:
        effectiveSettings.mode === 'demo'
          ? modelOverride?.trim()
            ? `${modelOverride.trim()} (demo)`
            : 'branchlens-local-bm25 (demo)'
          : effectiveSettings.model,
      status: 'streaming',
      createdAt: new Date().toISOString(),
      position,
    };

    const nextWorkspace: Workspace = {
      ...state.workspace,
      nodes: [...state.workspace.nodes, newNode],
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, nextWorkspace, { recordUndo: true });
    set({ selectedNodeIds: [nodeId] });

    const controller = new AbortController();
    abortControllers.set(nodeId, controller);

    try {
      const result = await generateResearchNode({
        prompt: pinnedCitation
          ? `${newNode.prompt}\n\nFocus specifically on this verbatim quote from [${pinnedCitation.label}]: "${pinnedCitation.quote}"`
          : newNode.prompt,
        kind,
        lineage,
        sources: get().workspace.sources,
        settings: effectiveSettings,
        signal: controller.signal,
        onToken: (accumulatedAnswer) => {
          set((curr) => ({
            workspace: {
              ...curr.workspace,
              nodes: curr.workspace.nodes.map((n) =>
                n.id === nodeId ? { ...n, answer: accumulatedAnswer } : n,
              ),
            },
          }));
        },
      });

      const mergedCitations: Citation[] = pinnedCitation
        ? [
            pinnedCitation,
            ...result.citations.filter(
              (c) =>
                !(
                  c.sourceId === pinnedCitation.sourceId &&
                  c.startOffset === pinnedCitation.startOffset
                ),
            ),
          ]
        : result.citations;

      const completedWorkspace: Workspace = {
        ...get().workspace,
        updatedAt: new Date().toISOString(),
        nodes: get().workspace.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                answer: result.answer,
                citations: mergedCitations,
                model:
                  effectiveSettings.mode === 'demo' && modelOverride?.trim()
                    ? `${modelOverride.trim()} (demo)`
                    : result.modelUsed,
                status: 'idle',
                errorMessage: undefined,
              }
            : n,
        ),
      };
      syncAndPersist(set, get, completedWorkspace);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const message = isAbort
        ? 'Generation stopped by user.'
        : err instanceof Error
          ? err.message
          : 'Unknown generation error';

      const failedWorkspace: Workspace = {
        ...get().workspace,
        updatedAt: new Date().toISOString(),
        nodes: get().workspace.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                status: isAbort ? 'idle' : 'error',
                errorMessage: isAbort ? undefined : message,
                answer: n.answer || (isAbort ? '_Generation stopped._' : ''),
              }
            : n,
        ),
      };
      syncAndPersist(set, get, failedWorkspace);
    } finally {
      abortControllers.delete(nodeId);
    }

    return nodeId;
  },

  createParallelFork: async ({
    parentIds,
    prompt,
    leftTitle,
    leftKind,
    leftModel,
    rightTitle,
    rightKind,
    rightModel,
  }) => {
    const leftPromise = get().createBranchNode({
      parentIds,
      kind: leftKind,
      title: leftTitle,
      prompt,
      modelOverride: leftModel,
    });
    const rightPromise = get().createBranchNode({
      parentIds,
      kind: rightKind,
      title: rightTitle,
      prompt,
      modelOverride: rightModel,
    });
    const [leftId, rightId] = await Promise.all([leftPromise, rightPromise]);
    set({ selectedNodeIds: [leftId, rightId] });
    return [leftId, rightId];
  },

  stopAutoResearch: () => {
    if (autoResearchController) {
      autoResearchController.abort();
      autoResearchController = null;
    }
    for (const controller of abortControllers.values()) {
      controller.abort();
    }
    abortControllers.clear();
    set({ autoResearchStatus: null });
    get().pushToast('Auto-Research pipeline stopped', 'info');
  },

  runAutoResearch: async (goal) => {
    const cleanGoal = goal.trim();
    if (!cleanGoal) return;

    if (autoResearchController) {
      autoResearchController.abort();
    }
    const controller = new AbortController();
    autoResearchController = controller;

    try {
      // Stage 1: Planner decomposes goal into 3 parallel angles
      set({
        autoResearchStatus: {
          running: true,
          step: 1,
          label: 'Stage 1/3 · Planning 3 parallel research angles...',
          goal: cleanGoal,
        },
      });

      const plan = await planAutoResearch(
        cleanGoal,
        get().workspace.sources,
        get().settings,
        controller.signal,
      );
      if (controller.signal.aborted) return;

      // Spawn Root Inquiry
      const rootId = await get().createBranchNode({
        parentIds: [],
        kind: 'root',
        title: plan.rootTitle,
        prompt: cleanGoal,
      });
      if (controller.signal.aborted) return;
      get().requestFocusNode(rootId);

      // Stage 2: 3 Parallel Workers stream simultaneously under the root
      set({
        autoResearchStatus: {
          running: true,
          step: 2,
          label: `Stage 2/3 · Exploring ${plan.branches.length} branches in parallel...`,
          goal: cleanGoal,
        },
      });

      const workerPromises = plan.branches.map((branch) =>
        get().createBranchNode({
          parentIds: [rootId],
          kind: branch.kind,
          title: branch.title,
          prompt: branch.prompt,
        }),
      );
      const workerIds = await Promise.all(workerPromises);
      if (controller.signal.aborted) return;

      // Tidy layout so the 3 parallel workers fan out symmetrically before synthesis
      get().tidyLayout();

      // Stage 3: Synthesizer merges all 3 parallel workers into a convergence node
      set({
        autoResearchStatus: {
          running: true,
          step: 3,
          label: 'Stage 3/3 · Synthesizing cross-branch findings & auditing citations...',
          goal: cleanGoal,
        },
      });

      const synthId = await get().createBranchNode({
        parentIds: workerIds,
        kind: 'synthesis',
        title: plan.synthesisTitle,
        prompt: plan.synthesisPrompt,
      });
      if (controller.signal.aborted) return;

      get().tidyLayout();
      get().requestFocusNode(synthId);
      set({ autoResearchStatus: null });
      get().pushToast(
        `Auto-Research complete: ${workerIds.length + 2} nodes grounded & synthesized`,
        'success',
      );
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      set({ autoResearchStatus: null });
      if (!isAbort) {
        get().pushToast(
          err instanceof Error ? err.message : 'Auto-Research encountered an error',
          'error',
        );
      }
    } finally {
      if (autoResearchController === controller) {
        autoResearchController = null;
      }
    }
  },

  regenerateNode: async (nodeId, { title, prompt, modelOverride }) => {
    const target = get().workspace.nodes.find((n) => n.id === nodeId);
    if (!target) return;

    const existingController = abortControllers.get(nodeId);
    if (existingController) existingController.abort();

    const effectiveSettings = modelOverride?.trim()
      ? { ...get().settings, model: modelOverride.trim() }
      : get().settings;
    const lineage = getAncestryLineage(target.parentIds, get().workspace.nodes);

    const streamingWorkspace: Workspace = {
      ...get().workspace,
      updatedAt: new Date().toISOString(),
      nodes: get().workspace.nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              title: title?.trim() || n.title,
              prompt: prompt.trim(),
              answer: '',
              citations: [],
              status: 'streaming',
              errorMessage: undefined,
            }
          : n,
      ),
    };
    syncAndPersist(set, get, streamingWorkspace, { recordUndo: true });

    const controller = new AbortController();
    abortControllers.set(nodeId, controller);

    try {
      const result = await generateResearchNode({
        prompt: prompt.trim(),
        kind: target.kind,
        lineage,
        sources: get().workspace.sources,
        settings: effectiveSettings,
        signal: controller.signal,
        onToken: (accumulatedAnswer) => {
          set((curr) => ({
            workspace: {
              ...curr.workspace,
              nodes: curr.workspace.nodes.map((n) =>
                n.id === nodeId ? { ...n, answer: accumulatedAnswer } : n,
              ),
            },
          }));
        },
      });

      const doneWorkspace: Workspace = {
        ...get().workspace,
        updatedAt: new Date().toISOString(),
        nodes: get().workspace.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                answer: result.answer,
                citations: result.citations,
                model: result.modelUsed,
                status: 'idle',
                errorMessage: undefined,
              }
            : n,
        ),
      };
      syncAndPersist(set, get, doneWorkspace);
      get().pushToast('Node regenerated with fresh citations', 'success');
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const message = isAbort
        ? 'Stopped by user.'
        : err instanceof Error
          ? err.message
          : 'Regeneration error';
      const failWorkspace: Workspace = {
        ...get().workspace,
        updatedAt: new Date().toISOString(),
        nodes: get().workspace.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                status: isAbort ? 'idle' : 'error',
                errorMessage: isAbort ? undefined : message,
              }
            : n,
        ),
      };
      syncAndPersist(set, get, failWorkspace);
    } finally {
      abortControllers.delete(nodeId);
    }
  },

  updateNodeDetails: (nodeId, updates) => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      updatedAt: new Date().toISOString(),
      nodes: curr.nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              title: updates.title !== undefined ? updates.title.trim() || n.title : n.title,
              answer: updates.answer !== undefined ? updates.answer : n.answer,
            }
          : n,
      ),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    get().pushToast('Node edits saved locally', 'success');
  },

  connectNodes: (sourceId, targetId) => {
    const curr = get().workspace;
    const target = curr.nodes.find((n) => n.id === targetId);
    if (!target || sourceId === targetId) return;
    if (target.parentIds.includes(sourceId)) return;

    if (wouldCreateCycle([sourceId], targetId, curr.nodes)) {
      get().pushToast('Cannot connect: would create a cycle in the research DAG.', 'warning');
      return;
    }

    const nextParentIds = [...target.parentIds, sourceId];
    const next: Workspace = {
      ...curr,
      updatedAt: new Date().toISOString(),
      nodes: curr.nodes.map((n) =>
        n.id === targetId
          ? {
              ...n,
              parentIds: nextParentIds,
              kind: nextParentIds.length >= 2 ? 'synthesis' : n.kind,
            }
          : n,
      ),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    get().pushToast('Connected branch edge in DAG', 'success');
  },

  disconnectEdge: (sourceId, targetId) => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      updatedAt: new Date().toISOString(),
      nodes: curr.nodes.map((n) =>
        n.id === targetId
          ? { ...n, parentIds: n.parentIds.filter((pid) => pid !== sourceId) }
          : n,
      ),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
  },

  cancelGeneration: (nodeId) => {
    const controller = abortControllers.get(nodeId);
    if (controller) {
      controller.abort();
      abortControllers.delete(nodeId);
    }
  },

  deleteNode: (nodeId) => {
    const controller = abortControllers.get(nodeId);
    if (controller) {
      controller.abort();
      abortControllers.delete(nodeId);
    }

    const curr = get().workspace;
    const filteredNodes = curr.nodes
      .filter((n) => n.id !== nodeId)
      .map((n) => ({
        ...n,
        parentIds: n.parentIds.filter((pid) => pid !== nodeId),
      }));

    const next: Workspace = {
      ...curr,
      nodes: filteredNodes,
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    set((s) => ({
      selectedNodeIds: s.selectedNodeIds.filter((id) => id !== nodeId),
      readerNodeId: s.readerNodeId === nodeId ? null : s.readerNodeId,
      activeHighlight: s.activeHighlight?.fromNodeId === nodeId ? null : s.activeHighlight,
    }));
    get().pushToast('Node removed (Cmd+Z to undo)', 'info');
  },

  updateNodePosition: (nodeId, position) => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      nodes: curr.nodes.map((n) => (n.id === nodeId ? { ...n, position } : n)),
    };
    syncAndPersist(set, get, next);
  },

  tidyLayout: () => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      nodes: computeDagLayout(curr.nodes),
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    get().pushToast('Applied layered DAG layout', 'info');
  },

  addSource: ({ title, author, url, tags, content }) => {
    const curr = get().workspace;
    const newSource: SourceDocument = {
      id: `src-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      shortCode: nextShortCode(curr.sources),
      title: title.trim(),
      author: author.trim() || 'User Source',
      url: url?.trim() || undefined,
      tags: tags.filter(Boolean),
      content: content.trim(),
      addedAt: new Date().toISOString(),
    };
    const next: Workspace = {
      ...curr,
      sources: [...curr.sources, newSource],
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    set({
      activeSourceId: newSource.id,
      activeHighlight: null,
      inspectorOpen: true,
    });
    get().pushToast(`Added source [${newSource.shortCode}] ${newSource.title}`, 'success');
    return newSource;
  },

  removeSource: (sourceId) => {
    const curr = get().workspace;
    const remaining = curr.sources.filter((s) => s.id !== sourceId);
    const next: Workspace = {
      ...curr,
      sources: remaining,
      updatedAt: new Date().toISOString(),
    };
    syncAndPersist(set, get, next, { recordUndo: true });
    set((s) => ({
      activeSourceId:
        s.activeSourceId === sourceId ? (remaining[0]?.id ?? null) : s.activeSourceId,
      activeHighlight: s.activeHighlight?.sourceId === sourceId ? null : s.activeHighlight,
    }));
  },

  inspectCitation: (highlight) => {
    set({
      activeSourceId: highlight.sourceId,
      activeHighlight: highlight,
      inspectorOpen: true,
    });
  },

  inspectSource: (sourceId) => {
    set({
      activeSourceId: sourceId,
      activeHighlight: null,
      inspectorOpen: true,
    });
  },

  closeInspector: () => set({ inspectorOpen: false }),

  resetDemoWorkspace: () => {
    for (const controller of abortControllers.values()) {
      controller.abort();
    }
    abortControllers.clear();
    const demo = createDemoWorkspace();
    const existing = get().workspaces.filter((w) => w.id !== demo.id);
    const nextWorkspaces = [demo, ...existing];
    set({
      workspaces: nextWorkspaces,
      activeWorkspaceId: demo.id,
      workspace: demo,
      selectedNodeIds: [],
      activeSourceId: demo.sources[0]?.id ?? null,
      activeHighlight: null,
      inspectorOpen: true,
      readerNodeId: null,
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: demo.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast('Demo workspace restored', 'info');
  },

  importWorkspace: (workspace) => {
    for (const controller of abortControllers.values()) {
      controller.abort();
    }
    abortControllers.clear();
    const imported: Workspace = {
      ...workspace,
      id: get().workspaces.some((w) => w.id === workspace.id)
        ? `${workspace.id}-${Date.now()}`
        : workspace.id,
    };
    const nextWorkspaces = [imported, ...get().workspaces];
    set({
      workspaces: nextWorkspaces,
      activeWorkspaceId: imported.id,
      workspace: imported,
      selectedNodeIds: [],
      activeSourceId: imported.sources[0]?.id ?? null,
      activeHighlight: null,
      inspectorOpen: true,
      readerNodeId: null,
      past: [],
      future: [],
    });
    void saveLibraryLocal({
      activeWorkspaceId: imported.id,
      workspaces: nextWorkspaces,
    });
    get().pushToast(`Imported workspace "${imported.name}"`, 'success');
  },
}));

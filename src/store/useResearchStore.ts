import { create } from 'zustand';
import { computeDagLayout, getAncestryLineage, getNextBranchPosition } from '../core/dag.ts';
import { generateResearchNode } from '../core/llmClient.ts';
import {
  loadSettingsLocal,
  loadWorkspaceLocal,
  saveSettingsLocal,
  saveWorkspaceLocal,
} from '../core/storage.ts';
import type {
  ActiveCitationHighlight,
  LLMSettings,
  NodeKind,
  ResearchNode,
  SourceDocument,
  Workspace,
} from '../core/types.ts';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';

export type ThemePreference = 'system' | 'light' | 'dark';

const abortControllers = new Map<string, AbortController>();

function persistWorkspaceAsync(workspace: Workspace) {
  void saveWorkspaceLocal(workspace);
}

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
    const saved = localStorage.getItem('branchlens_theme_v1');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

export interface CreateBranchArgs {
  parentIds: string[];
  kind: NodeKind;
  title: string;
  prompt: string;
  modelOverride?: string;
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
  workspace: Workspace;
  hydrated: boolean;
  settings: LLMSettings;
  theme: ThemePreference;
  selectedNodeIds: string[];
  activeSourceId: string | null;
  activeHighlight: ActiveCitationHighlight | null;
  inspectorOpen: boolean;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemePreference) => void;
  updateSettings: (partial: Partial<LLMSettings>) => void;

  toggleNodeSelection: (nodeId: string, multi: boolean) => void;
  setSelectedNodeIds: (nodeIds: string[]) => void;
  clearSelection: () => void;

  createBranchNode: (args: CreateBranchArgs) => Promise<string>;
  createParallelFork: (args: CreateParallelForkArgs) => Promise<[string, string]>;
  cancelGeneration: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  updateNodePosition: (nodeId: string, position: { x: number; y: number }) => void;
  tidyLayout: () => void;

  addSource: (args: AddSourceArgs) => SourceDocument;
  removeSource: (sourceId: string) => void;

  inspectCitation: (highlight: ActiveCitationHighlight) => void;
  inspectSource: (sourceId: string) => void;
  closeInspector: () => void;

  resetDemoWorkspace: () => void;
  importWorkspace: (workspace: Workspace) => void;
}

export const useResearchStore = create<ResearchState>((set, get) => ({
  workspace: createDemoWorkspace(),
  hydrated: false,
  settings: loadSettingsLocal(),
  theme: loadThemePreference(),
  selectedNodeIds: [],
  activeSourceId: 'src-kv-cache',
  activeHighlight: null,
  inspectorOpen: true,

  hydrate: async () => {
    const saved = await loadWorkspaceLocal();
    if (saved && saved.nodes.length > 0) {
      set({
        workspace: saved,
        hydrated: true,
        activeSourceId: saved.sources[0]?.id ?? null,
      });
    } else {
      const demo = createDemoWorkspace();
      set({
        workspace: demo,
        hydrated: true,
        activeSourceId: demo.sources[0]?.id ?? null,
      });
      persistWorkspaceAsync(demo);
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

  createBranchNode: async ({ parentIds, kind, title, prompt, modelOverride }) => {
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
      citations: [],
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
    set({ workspace: nextWorkspace, selectedNodeIds: [nodeId] });

    const controller = new AbortController();
    abortControllers.set(nodeId, controller);

    try {
      const result = await generateResearchNode({
        prompt: newNode.prompt,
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

      const completedWorkspace: Workspace = {
        ...get().workspace,
        updatedAt: new Date().toISOString(),
        nodes: get().workspace.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                answer: result.answer,
                citations: result.citations,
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
      set({ workspace: completedWorkspace });
      persistWorkspaceAsync(completedWorkspace);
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
      set({ workspace: failedWorkspace });
      persistWorkspaceAsync(failedWorkspace);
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
    set((s) => ({
      workspace: next,
      selectedNodeIds: s.selectedNodeIds.filter((id) => id !== nodeId),
      activeHighlight: s.activeHighlight?.fromNodeId === nodeId ? null : s.activeHighlight,
    }));
    persistWorkspaceAsync(next);
  },

  updateNodePosition: (nodeId, position) => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      nodes: curr.nodes.map((n) => (n.id === nodeId ? { ...n, position } : n)),
    };
    set({ workspace: next });
    persistWorkspaceAsync(next);
  },

  tidyLayout: () => {
    const curr = get().workspace;
    const next: Workspace = {
      ...curr,
      nodes: computeDagLayout(curr.nodes),
      updatedAt: new Date().toISOString(),
    };
    set({ workspace: next });
    persistWorkspaceAsync(next);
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
    set({
      workspace: next,
      activeSourceId: newSource.id,
      activeHighlight: null,
      inspectorOpen: true,
    });
    persistWorkspaceAsync(next);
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
    set((s) => ({
      workspace: next,
      activeSourceId:
        s.activeSourceId === sourceId ? (remaining[0]?.id ?? null) : s.activeSourceId,
      activeHighlight: s.activeHighlight?.sourceId === sourceId ? null : s.activeHighlight,
    }));
    persistWorkspaceAsync(next);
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
    set({
      workspace: demo,
      selectedNodeIds: [],
      activeSourceId: demo.sources[0]?.id ?? null,
      activeHighlight: null,
      inspectorOpen: true,
    });
    persistWorkspaceAsync(demo);
  },

  importWorkspace: (workspace) => {
    for (const controller of abortControllers.values()) {
      controller.abort();
    }
    abortControllers.clear();
    set({
      workspace,
      selectedNodeIds: [],
      activeSourceId: workspace.sources[0]?.id ?? null,
      activeHighlight: null,
      inspectorOpen: true,
    });
    persistWorkspaceAsync(workspace);
  },
}));

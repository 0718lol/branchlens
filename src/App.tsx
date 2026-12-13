import { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Download,
  ExternalLink,
  GitBranch,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { AddSourceModal } from './components/AddSourceModal.tsx';
import { AutoResearchModal } from './components/AutoResearchModal.tsx';
import { CommandPaletteModal } from './components/CommandPaletteModal.tsx';
import { CompareBranchesModal } from './components/CompareBranchesModal.tsx';
import { ComposerModal, type ComposerContext } from './components/ComposerModal.tsx';
import { ExportModal } from './components/ExportModal.tsx';
import { NodeReaderModal } from './components/NodeReaderModal.tsx';
import { ResearchCanvas } from './components/ResearchCanvas.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { SourceInspector } from './components/SourceInspector.tsx';
import { SourceSidebar } from './components/SourceSidebar.tsx';
import { ToastStack } from './components/ToastStack.tsx';
import { WorkspaceModal } from './components/WorkspaceModal.tsx';
import { useResearchStore, type ThemePreference } from './store/useResearchStore.ts';

const THEME_CYCLE: ThemePreference[] = ['system', 'dark', 'light'];

export function App() {
  const hydrate = useResearchStore((s) => s.hydrate);
  const workspace = useResearchStore((s) => s.workspace);
  const settings = useResearchStore((s) => s.settings);
  const theme = useResearchStore((s) => s.theme);
  const setTheme = useResearchStore((s) => s.setTheme);
  const createBranchNode = useResearchStore((s) => s.createBranchNode);
  const createParallelFork = useResearchStore((s) => s.createParallelFork);
  const tidyLayout = useResearchStore((s) => s.tidyLayout);
  const clearSelection = useResearchStore((s) => s.clearSelection);
  const undo = useResearchStore((s) => s.undo);
  const redo = useResearchStore((s) => s.redo);
  const readerNodeId = useResearchStore((s) => s.readerNodeId);

  const [composerContext, setComposerContext] = useState<ComposerContext | null>(null);
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(false);
  const [autoResearchOpen, setAutoResearchOpen] = useState(false);
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);

  const anyModalOpen =
    Boolean(composerContext) ||
    addSourceOpen ||
    settingsOpen ||
    exportOpen ||
    paletteOpen ||
    workspacesOpen ||
    autoResearchOpen ||
    Boolean(comparePair) ||
    Boolean(readerNodeId);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyResolvedTheme = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      root.setAttribute('data-theme', resolved);
    };

    applyResolvedTheme();
    mq.addEventListener('change', applyResolvedTheme);
    return () => mq.removeEventListener('change', applyResolvedTheme);
  }, [theme]);

  // Global keyboard shortcuts (Cmd+K palette, Cmd+Z / Cmd+Shift+Z undo/redo, N/T/E/Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (mod && !isTyping && !anyModalOpen) {
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          redo();
          return;
        }
      }

      if (anyModalOpen || mod || e.altKey || isTyping) return;

      if (key === 'n') {
        e.preventDefault();
        setComposerContext({ kind: 'root', parentNodes: [] });
      } else if (key === 't') {
        e.preventDefault();
        tidyLayout();
      } else if (key === 'e') {
        e.preventDefault();
        setExportOpen(true);
      } else if (e.key === 'Escape') {
        clearSelection();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyModalOpen, tidyLayout, clearSelection, undo, redo]);

  const handleRequestBranch = useCallback(
    (parentId: string, kind: 'branch' | 'critique') => {
      const parent = workspace.nodes.find((n) => n.id === parentId);
      if (!parent) return;
      setComposerContext({ kind, parentNodes: [parent], parallel: false });
    },
    [workspace.nodes],
  );

  const handleRequestParallelFork = useCallback(
    (parentId: string) => {
      const parent = workspace.nodes.find((n) => n.id === parentId);
      if (!parent) return;
      setComposerContext({ kind: 'branch', parentNodes: [parent], parallel: true });
    },
    [workspace.nodes],
  );

  const handleRequestSynthesis = useCallback(
    (parentIds: string[]) => {
      const parents = workspace.nodes.filter((n) => parentIds.includes(n.id));
      if (parents.length < 2) return;
      setComposerContext({ kind: 'synthesis', parentNodes: parents, parallel: false });
    },
    [workspace.nodes],
  );

  const handleOpenNewRoot = useCallback(() => {
    setComposerContext({ kind: 'root', parentNodes: [], parallel: false });
  }, []);

  const cycleTheme = () => {
    const nextIdx = (THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length;
    setTheme(THEME_CYCLE[nextIdx]);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navigation Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <GitBranch className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                BranchLens
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 lg:inline-block dark:text-indigo-300">
                Local-First Research IDE
              </span>
            </div>
          </div>

          {/* Cmd+K Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-indigo-500/50 hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search nodes, sources, actions...</span>
            <kbd className="ml-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
              ⌘K
            </kbd>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Active Runtime Pill */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-indigo-500/50"
          >
            <Cpu className="h-3.5 w-3.5 text-indigo-500" />
            <span className="max-w-[160px] truncate font-mono text-[11px]">
              {settings.mode === 'demo' ? 'Local BM25 Demo' : settings.model}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            title="Export Markdown Report (Shortcut: E)"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open model settings"
            title="Model & Runtime Settings"
            className="rounded-xl border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`Theme: ${theme}`}
            className="rounded-xl border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>

          <a
            href="https://github.com/0718lol/branchlens"
            target="_blank"
            rel="noreferrer"
            aria-label="View BranchLens on GitHub"
            title="Star BranchLens on GitHub"
            className="hidden items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] xl:inline-flex"
          >
            GitHub
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <SourceSidebar
          onOpenAddSource={() => setAddSourceOpen(true)}
          onOpenNewRoot={handleOpenNewRoot}
          onOpenWorkspaces={() => setWorkspacesOpen(true)}
          onOpenAutoResearch={() => setAutoResearchOpen(true)}
        />
        <ResearchCanvas
          onRequestBranch={handleRequestBranch}
          onRequestParallelFork={handleRequestParallelFork}
          onRequestSynthesis={handleRequestSynthesis}
          onRequestCompare={(pair) => setComparePair(pair)}
          onOpenNewRoot={handleOpenNewRoot}
        />
        <SourceInspector />
      </main>

      {/* Native <dialog> Modals */}
      <ComposerModal
        context={composerContext}
        onClose={() => setComposerContext(null)}
        onSubmitSingle={(payload) => {
          void createBranchNode(payload);
        }}
        onSubmitParallel={(payload) => {
          void createParallelFork(payload);
        }}
      />
      <AutoResearchModal
        open={autoResearchOpen}
        onClose={() => setAutoResearchOpen(false)}
      />
      <CompareBranchesModal
        nodeIds={comparePair}
        onClose={() => setComparePair(null)}
        onMergeSelected={(ids) => handleRequestSynthesis(ids)}
      />
      <AddSourceModal open={addSourceOpen} onClose={() => setAddSourceOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <WorkspaceModal open={workspacesOpen} onClose={() => setWorkspacesOpen(false)} />
      <CommandPaletteModal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNewRoot={handleOpenNewRoot}
        onAutoResearch={() => setAutoResearchOpen(true)}
        onAddSource={() => setAddSourceOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenWorkspaces={() => setWorkspacesOpen(true)}
      />
      <NodeReaderModal />
      <ToastStack />
    </div>
  );
}
export default App;

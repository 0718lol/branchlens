import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FilePlus2,
  FolderKanban,
  GitBranch,
  LayoutGrid,
  Redo2,
  Search,
  Settings,
  Sparkles,
  Undo2,
  Zap,
} from 'lucide-react';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNewRoot: () => void;
  onAutoResearch: () => void;
  onAddSource: () => void;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenWorkspaces: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Actions' | 'Canvas Nodes' | 'Sources' | 'Workspaces';
  title: string;
  subtitle: string;
  icon: typeof Search;
  run: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  onNewRoot,
  onAutoResearch,
  onAddSource,
  onOpenSettings,
  onOpenExport,
  onOpenWorkspaces,
}: CommandPaletteModalProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const workspaces = useResearchStore((s) => s.workspaces);
  const requestFocusNode = useResearchStore((s) => s.requestFocusNode);
  const inspectSource = useResearchStore((s) => s.inspectSource);
  const switchWorkspace = useResearchStore((s) => s.switchWorkspace);
  const tidyLayout = useResearchStore((s) => s.tidyLayout);
  const undo = useResearchStore((s) => s.undo);
  const redo = useResearchStore((s) => s.redo);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'act-auto-research',
        group: 'Actions',
        title: 'Auto-Research Multi-Agent DAG Loop',
        subtitle: 'Planner -> 3 Parallel Workers -> Audited Synthesis',
        icon: Zap,
        run: onAutoResearch,
      },
      {
        id: 'act-new-root',
        group: 'Actions',
        title: 'New Root Research Inquiry',
        subtitle: 'Launch a fresh inquiry node (Shortcut: N)',
        icon: Sparkles,
        run: onNewRoot,
      },
      {
        id: 'act-add-source',
        group: 'Actions',
        title: 'Import PDF, arXiv Paper, or Web Article',
        subtitle: 'Add a local-first source document',
        icon: FilePlus2,
        run: onAddSource,
      },
      {
        id: 'act-tidy',
        group: 'Actions',
        title: 'Tidy DAG Auto-Layout',
        subtitle: 'Arrange canvas into centered topological layers (Shortcut: T)',
        icon: LayoutGrid,
        run: tidyLayout,
      },
      {
        id: 'act-export',
        group: 'Actions',
        title: 'Export Markdown Report / JSON Snapshot',
        subtitle: 'Generate citation-audited report (Shortcut: E)',
        icon: Download,
        run: onOpenExport,
      },
      {
        id: 'act-workspaces',
        group: 'Actions',
        title: 'Manage Workspaces & Templates',
        subtitle: `${workspaces.length} local workspaces stored in IndexedDB`,
        icon: FolderKanban,
        run: onOpenWorkspaces,
      },
      {
        id: 'act-settings',
        group: 'Actions',
        title: 'Configure Ollama / BYOK Model Settings',
        subtitle: 'Switch between offline BM25 demo and live LLM streaming',
        icon: Settings,
        run: onOpenSettings,
      },
      {
        id: 'act-undo',
        group: 'Actions',
        title: 'Undo Last Canvas Change',
        subtitle: 'Cmd+Z / Ctrl+Z',
        icon: Undo2,
        run: undo,
      },
      {
        id: 'act-redo',
        group: 'Actions',
        title: 'Redo Canvas Change',
        subtitle: 'Cmd+Shift+Z / Ctrl+Shift+Z',
        icon: Redo2,
        run: redo,
      },
    ];

    const nodeItems: PaletteItem[] = workspace.nodes.map((node) => ({
      id: `node-${node.id}`,
      group: 'Canvas Nodes',
      title: node.title,
      subtitle: `${node.kind.toUpperCase()} · ${node.prompt}`,
      icon: GitBranch,
      run: () => requestFocusNode(node.id),
    }));

    const sourceItems: PaletteItem[] = workspace.sources.map((src) => ({
      id: `src-${src.id}`,
      group: 'Sources',
      title: `[${src.shortCode}] ${src.title}`,
      subtitle: src.author,
      icon: BookOpen,
      run: () => inspectSource(src.id),
    }));

    const wsItems: PaletteItem[] = workspaces
      .filter((w) => w.id !== workspace.id)
      .map((w) => ({
        id: `ws-${w.id}`,
        group: 'Workspaces',
        title: `Switch to: ${w.name}`,
        subtitle: `${w.nodes.length} nodes · ${w.sources.length} sources`,
        icon: FolderKanban,
        run: () => switchWorkspace(w.id),
      }));

    return [...actions, ...nodeItems, ...sourceItems, ...wsItems];
  }, [
    workspace,
    workspaces,
    onNewRoot,
    onAutoResearch,
    onAddSource,
    tidyLayout,
    onOpenExport,
    onOpenWorkspaces,
    onOpenSettings,
    undo,
    redo,
    requestFocusNode,
    inspectSource,
    switchWorkspace,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <ModalDialog
      open={open}
      title="Command Palette"
      subtitle="Jump to any canvas node, inspect a source, switch workspaces, or trigger actions."
      onClose={onClose}
      maxWidthClass="max-w-[580px]"
    >
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                executeItem(filtered[activeIndex]);
              }
            }}
            placeholder="Search nodes, sources, workspaces, or commands..."
            aria-label="Command palette search"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pr-3 pl-9 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
        </div>

        <div className="bl-scroll max-h-[340px] space-y-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              No matching nodes, sources, or commands.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                    isActive
                      ? 'bg-indigo-500/15 text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-indigo-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {item.subtitle}
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

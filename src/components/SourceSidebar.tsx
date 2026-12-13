import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FilePlus2,
  FolderKanban,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { computeVerificationStats } from '../core/citations.ts';
import { useResearchStore } from '../store/useResearchStore.ts';

interface SourceSidebarProps {
  onOpenAddSource: () => void;
  onOpenNewRoot: () => void;
  onOpenWorkspaces: () => void;
  onOpenAutoResearch: () => void;
}

export function SourceSidebar({
  onOpenAddSource,
  onOpenNewRoot,
  onOpenWorkspaces,
  onOpenAutoResearch,
}: SourceSidebarProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const workspacesCount = useResearchStore((s) => s.workspaces.length);
  const activeSourceId = useResearchStore((s) => s.activeSourceId);
  const inspectSource = useResearchStore((s) => s.inspectSource);
  const removeSource = useResearchStore((s) => s.removeSource);
  const resetDemoWorkspace = useResearchStore((s) => s.resetDemoWorkspace);
  const [query, setQuery] = useState('');

  const allCitations = workspace.nodes.flatMap((n) => n.citations);
  const stats = computeVerificationStats(allCitations);

  const citationCountBySource = new Map<string, number>();
  for (const c of allCitations) {
    citationCountBySource.set(c.sourceId, (citationCountBySource.get(c.sourceId) ?? 0) + 1);
  }

  const normalizedQuery = query.trim().toLowerCase();
  const filteredSources = normalizedQuery
    ? workspace.sources.filter(
        (s) =>
          s.title.toLowerCase().includes(normalizedQuery) ||
          s.shortCode.toLowerCase().includes(normalizedQuery) ||
          s.author.toLowerCase().includes(normalizedQuery) ||
          s.tags.some((t) => t.toLowerCase().includes(normalizedQuery)) ||
          s.content.toLowerCase().includes(normalizedQuery),
      )
    : workspace.sources;

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Workspace Switcher & Summary Card */}
      <div className="border-b border-[var(--border-subtle)] p-3.5">
        <button
          type="button"
          onClick={onOpenWorkspaces}
          title="Switch, rename, or create local workspaces"
          className="group flex w-full items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-2.5 text-left transition hover:border-indigo-500/60"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <FolderKanban className="h-3 w-3" />
              <span>Workspace ({workspacesCount})</span>
            </div>
            <h2 className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-[var(--text-primary)]">
              {workspace.name}
            </h2>
          </div>
          <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[var(--text-secondary)] transition group-hover:text-indigo-500" />
        </button>

        {/* Grounding Trust Meter */}
        <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/70 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Grounding Audit
            </span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {stats.verifiedRate}% verified
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${stats.verifiedRate}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
            <span>{workspace.nodes.length} nodes</span>
            <span>
              {stats.exact} exact · {stats.fuzzy} fuzzy · {stats.unverified} unverified
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenAutoResearch}
            title="Planner -> 3 Parallel Workers -> Synthesizer"
            className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500"
          >
            <Zap className="h-3.5 w-3.5" />
            Auto-Research
          </button>
          <button
            type="button"
            onClick={onOpenNewRoot}
            title="New Root Inquiry (Shortcut: N)"
            className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/80 px-2.5 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-indigo-500/50 hover:bg-indigo-500/10"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-500" />
            New Root
            <kbd className="rounded border border-[var(--border-subtle)] px-1 font-mono text-[9px] text-[var(--text-secondary)]">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Sources Header + Search */}
      <div className="space-y-2 px-3 pt-3 pb-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Sources ({workspace.sources.length})</span>
          </div>
          <button
            type="button"
            onClick={onOpenAddSource}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] transition hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-300"
          >
            <FilePlus2 className="h-3 w-3" />
            PDF / arXiv
          </button>
        </div>

        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter sources or text..."
            aria-label="Filter sources"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-7 pl-8 text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Sources List */}
      <div className="bl-scroll flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        {filteredSources.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
            {workspace.sources.length === 0
              ? 'No sources yet. Import a PDF, arXiv paper, or note to enable verbatim citations.'
              : `No sources matched "${query}".`}
          </div>
        ) : (
          filteredSources.map((src) => {
            const isActive = activeSourceId === src.id;
            const refCount = citationCountBySource.get(src.id) ?? 0;
            return (
              <div
                key={src.id}
                onClick={() => inspectSource(src.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inspectSource(src.id);
                  }
                }}
                className={`group cursor-pointer rounded-xl border p-2.5 transition ${
                  isActive
                    ? 'border-indigo-500/60 bg-indigo-500/8'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-indigo-400/40 hover:bg-[var(--bg-surface-elevated)]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                      {src.shortCode}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {refCount} {refCount === 1 ? 'citation' : 'citations'}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${src.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSource(src.id);
                    }}
                    className="rounded p-1 text-[var(--text-secondary)] opacity-0 transition hover:bg-rose-500/15 hover:text-rose-500 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]">
                  {src.title}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[var(--text-secondary)]">
                  {src.author}
                </p>
                {src.tags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {src.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[var(--border-subtle)] p-3">
        <button
          type="button"
          onClick={resetDemoWorkspace}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Interactive Demo
        </button>
      </div>
    </aside>
  );
}

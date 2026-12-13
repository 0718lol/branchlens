import { useState, type FormEvent } from 'react';
import { GitBranch, Layers, Sparkles, Zap } from 'lucide-react';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface AutoResearchModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_GOALS = [
  'Compare long-context KV-cache scaling vs. hybrid BM25 retrieval for low-latency local-first research agents',
  'Design an enterprise-safe deep research architecture that prevents sibling context pollution and fabricated citations',
  'Audit the real latency, accuracy, and privacy bottlenecks across our loaded source corpus',
];

export function AutoResearchModal({ open, onClose }: AutoResearchModalProps) {
  const runAutoResearch = useResearchStore((s) => s.runAutoResearch);
  const sourcesCount = useResearchStore((s) => s.workspace.sources.length);
  const settings = useResearchStore((s) => s.settings);
  const [goal, setGoal] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;
    const submitted = goal.trim();
    setGoal('');
    onClose();
    void runAutoResearch(submitted);
  };

  return (
    <ModalDialog
      open={open}
      title="Auto-Research Multi-Agent DAG Loop"
      subtitle="Planner decomposes your goal → 3 parallel workers explore & critique simultaneously → Synthesizer converges verified citations."
      onClose={onClose}
      maxWidthClass="max-w-[640px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Visual 3-Stage Pipeline Strip */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/55 p-3 text-center">
          <div>
            <Sparkles className="mx-auto h-4 w-4 text-indigo-500" />
            <div className="mt-1 text-[11px] font-semibold text-[var(--text-primary)]">
              1. Planner
            </div>
            <div className="text-[10px] text-[var(--text-secondary)]">
              Root + 3 sub-angles
            </div>
          </div>
          <div>
            <GitBranch className="mx-auto h-4 w-4 text-sky-500" />
            <div className="mt-1 text-[11px] font-semibold text-[var(--text-primary)]">
              2. 3× Parallel Workers
            </div>
            <div className="text-[10px] text-[var(--text-secondary)]">
              Isolated DAG streams
            </div>
          </div>
          <div>
            <Layers className="mx-auto h-4 w-4 text-emerald-500" />
            <div className="mt-1 text-[11px] font-semibold text-[var(--text-primary)]">
              3. Synthesizer
            </div>
            <div className="text-[10px] text-[var(--text-secondary)]">
              Audited final merge
            </div>
          </div>
        </div>

        {/* Sample One-Click Goals */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            Try an instant research goal ({sourcesCount} local sources attached ·{' '}
            {settings.mode === 'demo' ? 'Offline BM25 Engine' : settings.model}):
          </span>
          <div className="space-y-1.5">
            {SAMPLE_GOALS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setGoal(sample)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition hover:border-indigo-500/60 hover:bg-indigo-500/8"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="auto-research-goal"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Research Goal
          </label>
          <textarea
            id="auto-research-goal"
            required
            autoFocus
            rows={3}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Describe what you want BranchLens to decompose, investigate in parallel, and synthesize..."
            className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!goal.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            Launch Auto-Research Tree
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

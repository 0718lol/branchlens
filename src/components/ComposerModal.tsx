import { useEffect, useState, type FormEvent } from 'react';
import { GitBranch, Layers, ShieldAlert, Sparkles, Split } from 'lucide-react';
import type { NodeKind, ResearchNode } from '../core/types.ts';
import {
  useResearchStore,
  type CreateBranchArgs,
  type CreateParallelForkArgs,
} from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

export interface ComposerContext {
  kind: NodeKind;
  parentNodes: ResearchNode[];
  parallel?: boolean;
}

interface ComposerModalProps {
  context: ComposerContext | null;
  onClose: () => void;
  onSubmitSingle: (payload: CreateBranchArgs) => void;
  onSubmitParallel: (payload: CreateParallelForkArgs) => void;
}

const PRESET_LENSES: Record<NodeKind, Array<{ label: string; title: string; prompt: string }>> = {
  root: [
    {
      label: 'Compare Architecture Tradeoffs',
      title: 'Tradeoff Comparison Across Loaded Sources',
      prompt:
        'Compare latency, accuracy, and privacy tradeoffs across all loaded sources with exact numbers.',
    },
    {
      label: 'Extract Quantitative Benchmarks',
      title: 'Quantitative Benchmarks & Metrics Digest',
      prompt:
        'Extract every concrete percentage, latency multiplier, and benchmark metric from the sources.',
    },
  ],
  branch: [
    {
      label: 'Deep Dive Quantitative Evidence',
      title: 'Deep Dive: Quantitative Evidence',
      prompt:
        'Drill deeper into the quantitative numbers and implementation details behind this branch.',
    },
    {
      label: 'Alternative Approach',
      title: 'Alternative Architecture Path',
      prompt:
        'What is a practical alternative architecture to the parent conclusion, and what do the sources say?',
    },
  ],
  critique: [
    {
      label: 'Stress-Test Failure Modes',
      title: 'Critique: Hidden Failure Modes',
      prompt:
        'What are the strongest counter-arguments, edge cases, and operational failure modes against the parent node?',
    },
    {
      label: 'Cost & Latency Bottlenecks',
      title: 'Critique: Cost & Latency Ceiling',
      prompt:
        'Challenge the scalability, TTFT latency, and token cost assumptions in the parent branch.',
    },
  ],
  synthesis: [
    {
      label: 'Reconcile & Recommend',
      title: 'Cross-Branch Synthesis & Final Architecture',
      prompt:
        'Reconcile the evidence across all selected branches into a unified, concrete engineering recommendation.',
    },
    {
      label: 'Decision Matrix',
      title: 'Merged Decision Matrix',
      prompt:
        'Summarize where the selected branches agree, where they conflict, and what criteria decide between them.',
    },
  ],
};

export function ComposerModal({
  context,
  onClose,
  onSubmitSingle,
  onSubmitParallel,
}: ComposerModalProps) {
  const settings = useResearchStore((s) => s.settings);
  const [parallelMode, setParallelMode] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [leftTitle, setLeftTitle] = useState('Supporting Deep Dive');
  const [rightTitle, setRightTitle] = useState('Critical Counter-Analysis');
  const [leftModel, setLeftModel] = useState('');
  const [rightModel, setRightModel] = useState('');

  useEffect(() => {
    if (context) {
      setParallelMode(Boolean(context.parallel));
      setTitle('');
      setPrompt('');
      setLeftTitle('Supporting Deep Dive');
      setRightTitle('Critical Counter-Analysis');
      setLeftModel(settings.mode === 'openai-compatible' ? settings.model : '');
      setRightModel('');
    }
  }, [context, settings.mode, settings.model]);

  const kind = context?.kind ?? 'root';
  const parents = context?.parentNodes ?? [];
  const presets = PRESET_LENSES[kind];
  const canParallel = kind !== 'synthesis';

  const meta = parallelMode
    ? {
        heading: 'Fork 2 Parallel Comparison Branches',
        subtitle:
          'Stream a Supporting Deep Dive and a Critical Counter-Analysis side-by-side from the exact same ancestor lineage.',
        cta: 'Launch Parallel ×2 Fork',
        icon: Split,
      }
    : kind === 'root'
      ? {
          heading: 'New Root Research Inquiry',
          subtitle: 'Start a fresh research tree grounded in your loaded workspace sources.',
          cta: 'Launch Root Inquiry',
          icon: Sparkles,
        }
      : kind === 'critique'
        ? {
            heading: 'Spawn Critical Counter-Branch',
            subtitle:
              'Stress-test the parent node with counter-evidence using isolated ancestor lineage.',
            cta: 'Run Critique Branch',
            icon: ShieldAlert,
          }
        : kind === 'synthesis'
          ? {
              heading: `Synthesize ${parents.length} Selected Branches`,
              subtitle:
                'Converge multiple independent branches into one cross-referenced synthesis node.',
              cta: 'Synthesize Branches',
              icon: Layers,
            }
          : {
              heading: 'Branch From Node',
              subtitle:
                'Fork a new exploration inheriting ONLY this node’s ancestor lineage (zero sibling pollution).',
              cta: 'Create Branch',
              icon: GitBranch,
            };

  const Icon = meta.icon;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!context || !prompt.trim()) return;

    if (parallelMode) {
      onSubmitParallel({
        parentIds: parents.map((p) => p.id),
        prompt: prompt.trim(),
        leftTitle: leftTitle.trim() || 'Branch A: Deep Dive',
        leftKind: 'branch',
        leftModel: leftModel.trim() || undefined,
        rightTitle: rightTitle.trim() || 'Branch B: Critique',
        rightKind: 'critique',
        rightModel: rightModel.trim() || undefined,
      });
    } else {
      onSubmitSingle({
        parentIds: parents.map((p) => p.id),
        kind: context.kind,
        title: title.trim() || prompt.trim().slice(0, 56),
        prompt: prompt.trim(),
      });
    }
    onClose();
  };

  return (
    <ModalDialog
      open={Boolean(context)}
      title={meta.heading}
      subtitle={meta.subtitle}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {canParallel && (
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setParallelMode(false)}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                !parallelMode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Single Branch
            </button>
            <button
              type="button"
              onClick={() => setParallelMode(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium transition ${
                parallelMode
                  ? 'bg-[var(--bg-surface)] text-indigo-600 shadow-xs dark:text-indigo-300'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Split className="h-3.5 w-3.5" />
              Parallel ×2 Compare
            </button>
          </div>
        )}

        {parents.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Inherited Parent Context ({parents.length})
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {parents.map((p) => (
                <span
                  key={p.id}
                  className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                >
                  {p.title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Quick Preset Chips */}
        <div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            Quick research lenses:
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setTitle(preset.title);
                  setPrompt(preset.prompt);
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs text-[var(--text-primary)] transition hover:border-indigo-500/50 hover:bg-indigo-500/10"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {parallelMode ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300">
                Left Branch (Deep Dive)
              </span>
              <input
                type="text"
                value={leftTitle}
                onChange={(e) => setLeftTitle(e.target.value)}
                placeholder="Branch A title"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
              {settings.mode === 'openai-compatible' && (
                <input
                  type="text"
                  value={leftModel}
                  onChange={(e) => setLeftModel(e.target.value)}
                  placeholder={`Model (default: ${settings.model})`}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-indigo-500"
                />
              )}
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Right Branch (Critique)
              </span>
              <input
                type="text"
                value={rightTitle}
                onChange={(e) => setRightTitle(e.target.value)}
                placeholder="Branch B title"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
              {settings.mode === 'openai-compatible' && (
                <input
                  type="text"
                  value={rightModel}
                  onChange={(e) => setRightModel(e.target.value)}
                  placeholder="Optional 2nd model (e.g. deepseek-chat)"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-indigo-500"
                />
              )}
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="node-title-input"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Node Title <span className="text-[var(--text-secondary)]">(optional)</span>
            </label>
            <input
              id="node-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Reranking Latency vs. Recall Ceiling"
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="node-prompt-input"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Research Prompt
          </label>
          <textarea
            id="node-prompt-input"
            required
            autoFocus
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a focused question. Every claim will be checked against your workspace sources..."
            className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!prompt.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <Icon className="h-3.5 w-3.5" />
            {meta.cta}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

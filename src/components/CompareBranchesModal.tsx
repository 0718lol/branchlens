import { useMemo } from 'react';
import { CheckCircle2, GitMerge, Scale } from 'lucide-react';
import { compareBranches } from '../core/compare.ts';
import type { Citation } from '../core/types.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';
import { SafeMarkdownText } from './SafeMarkdownText.tsx';

interface CompareBranchesModalProps {
  nodeIds: [string, string] | null;
  onClose: () => void;
  onMergeSelected: (nodeIds: [string, string]) => void;
}

export function CompareBranchesModal({
  nodeIds,
  onClose,
  onMergeSelected,
}: CompareBranchesModalProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const inspectCitation = useResearchStore((s) => s.inspectCitation);

  const report = useMemo(() => {
    if (!nodeIds) return null;
    const left = workspace.nodes.find((n) => n.id === nodeIds[0]);
    const right = workspace.nodes.find((n) => n.id === nodeIds[1]);
    if (!left || !right) return null;
    return compareBranches(left, right, workspace.nodes, workspace.sources);
  }, [nodeIds, workspace.nodes, workspace.sources]);

  if (!report || !nodeIds) return null;

  const openCitation = (cit: Citation, fromNodeId: string) => {
    inspectCitation({
      sourceId: cit.sourceId,
      citationId: cit.id,
      startOffset: cit.startOffset,
      endOffset: cit.endOffset,
      quote: cit.quote,
      status: cit.status,
      fromNodeId,
    });
    onClose();
  };

  return (
    <ModalDialog
      open={Boolean(report)}
      title="Side-by-Side Branch Comparison & Evidence Matrix"
      subtitle="Audit consensus vs. blind-spot citations, token budgets, and model claims across two independent branches."
      onClose={onClose}
      maxWidthClass="max-w-[920px]"
    >
      <div className="space-y-4">
        {/* Quantitative Summary Header */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            { label: 'Branch A', data: report.left, accent: 'border-sky-500/40 bg-sky-500/5' },
            { label: 'Branch B', data: report.right, accent: 'border-amber-500/40 bg-amber-500/5' },
          ].map(({ label, data, accent }) => (
            <div key={data.node.id} className={`rounded-xl border p-3 ${accent}`}>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {label} · {data.node.kind}
                </span>
                <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                  {data.node.model}
                </span>
              </div>
              <h2 className="mt-1 line-clamp-1 text-sm font-semibold text-[var(--text-primary)]">
                {data.node.title}
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px]">
                <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-emerald-600 dark:text-emerald-400">
                  {data.verifiedRate}% verified ({data.citationCount})
                </span>
                <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-primary)]">
                  ~{data.tokens} tokens
                </span>
                {data.savedPercent > 0 && (
                  <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-indigo-600 dark:text-indigo-300">
                    -{data.savedPercent}% ctx saved
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Evidence Overlap Matrix */}
        <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Scale className="h-4 w-4 text-indigo-500" />
              Evidence Provenance Overlap Matrix
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                {report.sharedSourceCount} Shared Consensus
              </span>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-medium text-sky-700 dark:text-sky-300">
                {report.leftOnlySourceCount} Only in A
              </span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                {report.rightOnlySourceCount} Only in B
              </span>
            </div>
          </div>

          {report.sourceRows.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Neither branch has attached citations yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {report.sourceRows.map((row) => (
                <div
                  key={row.sourceId}
                  className="grid grid-cols-1 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-3 py-2 text-xs md:grid-cols-12"
                >
                  <div className="md:col-span-5">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                        {row.shortCode}
                      </span>
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {row.title}
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    {row.leftCitations.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.leftCitations.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => openCitation(c, report.left.node.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-700 hover:bg-sky-500/25 dark:text-sky-300"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            A#{idx + 1} ({c.status})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[var(--text-secondary)] opacity-60">
                        — Not cited in A
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-4">
                    {row.rightCitations.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {row.rightCitations.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => openCitation(c, report.right.node.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            B#{idx + 1} ({c.status})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[var(--text-secondary)] opacity-60">
                        — Not cited in B
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Side-by-Side Answers */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="bl-scroll max-h-[280px] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300">
              Branch A Analysis
            </div>
            <SafeMarkdownText text={report.left.node.answer} />
          </div>
          <div className="bl-scroll max-h-[280px] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Branch B Analysis
            </div>
            <SafeMarkdownText text={report.right.node.answer} />
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onMergeSelected(nodeIds);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <GitMerge className="h-3.5 w-3.5" />
            Reconcile &amp; Synthesize Both
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

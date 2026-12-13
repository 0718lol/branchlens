import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  Quote,
  X,
} from 'lucide-react';
import { useResearchStore } from '../store/useResearchStore.ts';

export function SourceInspector() {
  const workspace = useResearchStore((s) => s.workspace);
  const activeSourceId = useResearchStore((s) => s.activeSourceId);
  const activeHighlight = useResearchStore((s) => s.activeHighlight);
  const inspectorOpen = useResearchStore((s) => s.inspectorOpen);
  const closeInspector = useResearchStore((s) => s.closeInspector);
  const inspectCitation = useResearchStore((s) => s.inspectCitation);

  const markRef = useRef<HTMLElement>(null);

  const source = workspace.sources.find((s) => s.id === activeSourceId) ?? null;

  // Scroll highlighted verbatim quote smoothly into center view whenever activeHighlight changes
  useEffect(() => {
    if (activeHighlight && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight]);

  if (!inspectorOpen) return null;

  const isHighlightingThisSource =
    source !== null &&
    activeHighlight !== null &&
    activeHighlight.sourceId === source.id &&
    activeHighlight.startOffset >= 0 &&
    activeHighlight.endOffset > activeHighlight.startOffset &&
    activeHighlight.endOffset <= source.content.length;

  // Collect all citations across the canvas that reference this source
  const backlinks = source
    ? workspace.nodes.flatMap((node) =>
        node.citations
          .filter((c) => c.sourceId === source.id)
          .map((citation) => ({ node, citation })),
      )
    : [];

  return (
    <aside className="flex h-full w-[360px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <FileSearch className="h-4 w-4 text-indigo-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Source Provenance
          </h2>
        </div>
        <button
          type="button"
          onClick={closeInspector}
          aria-label="Close source inspector"
          className="rounded-lg p-1 text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!source ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-[var(--text-secondary)]">
          <Quote className="mb-2 h-6 w-6 opacity-40" />
          <p>Click any source on the left or any citation badge on a canvas node to verify exact verbatim quotes.</p>
        </div>
      ) : (
        <div className="bl-scroll flex-1 overflow-y-auto p-4">
          {/* Source Metadata */}
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">
              {source.shortCode}
            </span>
            {source.url && (
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-indigo-500 hover:underline"
              >
                Original Link
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <h3 className="mt-2 text-sm font-semibold leading-snug text-[var(--text-primary)]">
            {source.title}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{source.author}</p>

          {/* Active Citation Verification Banner */}
          {activeHighlight && activeHighlight.sourceId === source.id && (
            <div
              className={`mt-3 rounded-xl border p-3 text-xs ${
                activeHighlight.status === 'exact'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : activeHighlight.status === 'fuzzy'
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {activeHighlight.status === 'exact' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                <span>
                  {activeHighlight.status === 'exact'
                    ? 'Exact Verbatim Span Verified'
                    : activeHighlight.status === 'fuzzy'
                      ? 'Fuzzy Span Match Located'
                      : 'Unverified Quote — Possible Hallucination'}
                </span>
              </div>
              {activeHighlight.startOffset >= 0 ? (
                <p className="mt-1 font-mono text-[10px] opacity-80">
                  Char offsets [{activeHighlight.startOffset}..{activeHighlight.endOffset}]
                </p>
              ) : (
                <p className="mt-1 text-[11px] opacity-90">
                  Claimed quote: &ldquo;{activeHighlight.quote}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* Full Source Text with Exact Offset Highlighting */}
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 p-3.5 text-xs leading-6 whitespace-pre-wrap text-[var(--text-primary)]/90">
            {isHighlightingThisSource && activeHighlight ? (
              <>
                {source.content.slice(0, activeHighlight.startOffset)}
                <mark
                  key={activeHighlight.citationId}
                  ref={markRef}
                  className="bl-citation-highlight rounded bg-amber-300/80 px-1 py-0.5 font-medium text-slate-950 dark:bg-amber-400/90 dark:text-slate-950"
                >
                  {source.content.slice(activeHighlight.startOffset, activeHighlight.endOffset)}
                </mark>
                {source.content.slice(activeHighlight.endOffset)}
              </>
            ) : (
              source.content
            )}
          </div>

          {/* Backlinks: Every Canvas Node Citing This Source */}
          <div className="mt-5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Canvas Claims Citing {source.shortCode} ({backlinks.length})
            </h4>
            {backlinks.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Not cited yet. Create or branch a node to ground claims in this source.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {backlinks.map(({ node, citation }) => (
                  <button
                    key={citation.id}
                    type="button"
                    onClick={() =>
                      inspectCitation({
                        sourceId: citation.sourceId,
                        citationId: citation.id,
                        startOffset: citation.startOffset,
                        endOffset: citation.endOffset,
                        quote: citation.quote,
                        status: citation.status,
                        fromNodeId: node.id,
                      })
                    }
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      activeHighlight?.citationId === citation.id
                        ? 'border-amber-500/60 bg-amber-500/10'
                        : 'border-[var(--border-subtle)] hover:border-indigo-400/50 hover:bg-[var(--bg-surface-elevated)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                        {node.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase text-emerald-600 dark:text-emerald-400">
                        {citation.status}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] italic text-[var(--text-secondary)]">
                      &ldquo;{citation.quote}&rdquo;
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  GitBranch,
  Layers,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { computeContextSavings, estimateNodeTokens } from '../core/tokens.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';
import { SafeMarkdownText } from './SafeMarkdownText.tsx';

export function NodeReaderModal() {
  const readerNodeId = useResearchStore((s) => s.readerNodeId);
  const openNodeReader = useResearchStore((s) => s.openNodeReader);
  const workspace = useResearchStore((s) => s.workspace);
  const settings = useResearchStore((s) => s.settings);
  const updateNodeDetails = useResearchStore((s) => s.updateNodeDetails);
  const regenerateNode = useResearchStore((s) => s.regenerateNode);
  const inspectCitation = useResearchStore((s) => s.inspectCitation);
  const requestFocusNode = useResearchStore((s) => s.requestFocusNode);

  const node = workspace.nodes.find((n) => n.id === readerNodeId) ?? null;

  const [tab, setTab] = useState<'read' | 'regenerate' | 'context'>('read');
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftAnswer, setDraftAnswer] = useState('');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [draftModel, setDraftModel] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (node) {
      setTab('read');
      setEditing(false);
      setDraftTitle(node.title);
      setDraftAnswer(node.answer);
      setDraftPrompt(node.prompt);
      setDraftModel(settings.mode === 'openai-compatible' ? settings.model : '');
    }
  }, [node?.id, settings.mode, settings.model]);

  const contextReport = useMemo(
    () => (node ? computeContextSavings(node.id, workspace.nodes) : null),
    [node, workspace.nodes],
  );

  if (!node || !contextReport) {
    return null;
  }

  const handleSaveManualEdits = (e: FormEvent) => {
    e.preventDefault();
    updateNodeDetails(node.id, { title: draftTitle, answer: draftAnswer });
    setEditing(false);
  };

  const handleRegenerate = (e: FormEvent) => {
    e.preventDefault();
    if (!draftPrompt.trim()) return;
    void regenerateNode(node.id, {
      title: draftTitle,
      prompt: draftPrompt,
      modelOverride: draftModel || undefined,
    });
    setTab('read');
  };

  const handleCopyNodeMd = async () => {
    const md = `## ${node.title}\n\n**Prompt:** ${node.prompt}\n\n${node.answer}`;
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <ModalDialog
      open={Boolean(node)}
      title={node.title}
      subtitle={`${node.kind.toUpperCase()} · ${node.model} · ~${estimateNodeTokens(node)} tokens · ${node.citations.length} citations`}
      onClose={() => openNodeReader(null)}
      maxWidthClass="max-w-[780px]"
    >
      <div className="space-y-4">
        {/* Tabs + Copy */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('read')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                tab === 'read'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Reader & Notes
            </button>
            <button
              type="button"
              onClick={() => setTab('regenerate')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                tab === 'regenerate'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-Prompt & Regenerate
            </button>
            <button
              type="button"
              onClick={() => setTab('context')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                tab === 'context'
                  ? 'bg-[var(--bg-surface)] text-indigo-600 shadow-xs dark:text-indigo-300'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              DAG Context Audit
              {contextReport.savedPercent > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  -{contextReport.savedPercent}% tokens
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyNodeMd()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy MD'}
          </button>
        </div>

        {/* TAB 1: Full Reader & Inline Editor */}
        {tab === 'read' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Research Prompt
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
                {node.prompt}
              </p>
            </div>

            {editing ? (
              <form onSubmit={handleSaveManualEdits} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Title
                  </label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Answer / Researcher Notes (Markdown)
                  </label>
                  <textarea
                    rows={10}
                    value={draftAnswer}
                    onChange={(e) => setDraftAnswer(e.target.value)}
                    className="bl-scroll mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Save Local Edits
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Synthesized Analysis
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTitle(node.title);
                      setDraftAnswer(node.answer);
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit Notes
                  </button>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <SafeMarkdownText text={node.answer || '_Generating..._'} />
                </div>

                {node.citations.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Verified Citations ({node.citations.length}) — Click to Highlight in Source Inspector
                    </h3>
                    <div className="space-y-2">
                      {node.citations.map((cit) => (
                        <button
                          key={cit.id}
                          type="button"
                          onClick={() => {
                            inspectCitation({
                              sourceId: cit.sourceId,
                              citationId: cit.id,
                              startOffset: cit.startOffset,
                              endOffset: cit.endOffset,
                              quote: cit.quote,
                              status: cit.status,
                              fromNodeId: node.id,
                            });
                            openNodeReader(null);
                          }}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3 text-left transition hover:border-indigo-500/60"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              [{cit.label}] · {cit.status.toUpperCase()} ({Math.round(cit.score * 100)}%)
                            </span>
                            {cit.startOffset >= 0 && (
                              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                                offsets [{cit.startOffset}..{cit.endOffset}]
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs italic text-[var(--text-primary)]/90">
                            &ldquo;{cit.quote}&rdquo;
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Edit Prompt & Regenerate */}
        {tab === 'regenerate' && (
          <form onSubmit={handleRegenerate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Node Title
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Updated Research Prompt
              </label>
              <textarea
                required
                rows={5}
                value={draftPrompt}
                onChange={(e) => setDraftPrompt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>

            {settings.mode === 'openai-compatible' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)]">
                  Model Override <span className="text-[var(--text-secondary)]">(optional)</span>
                </label>
                <input
                  type="text"
                  value={draftModel}
                  onChange={(e) => setDraftModel(e.target.value)}
                  placeholder={settings.model}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Regenerate In Place
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: DAG Context Isolation & Token Savings Audit */}
        {tab === 'context' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Tokens Saved vs. Linear Chat
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {contextReport.savedPercent}%
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {contextReport.savedTokens.toLocaleString()} tokens stripped
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Isolated Lineage Sent
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                  ~{contextReport.isolatedTokens.toLocaleString()}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {contextReport.lineageNodes.length} ancestor{' '}
                  {contextReport.lineageNodes.length === 1 ? 'node' : 'nodes'}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-3">
                <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Sibling Pollution Blocked
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {contextReport.excludedNodes.length}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  unrelated branches isolated
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  Included Ancestor Chain ({contextReport.lineageNodes.length})
                </div>
                <div className="mt-2 space-y-1.5">
                  {contextReport.lineageNodes.map((n, i) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        requestFocusNode(n.id);
                        openNodeReader(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 px-2.5 py-1.5 text-left text-xs transition hover:border-indigo-500/50"
                    >
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {i + 1}. {n.title}
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                        ~{estimateNodeTokens(n)}t
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <GitBranch className="h-4 w-4" />
                  Excluded Sibling Branches ({contextReport.excludedNodes.length})
                </div>
                {contextReport.excludedNodes.length === 0 ? (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    This node currently includes all canvas nodes (e.g., a root or full synthesis node).
                  </p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {contextReport.excludedNodes.map((n) => (
                      <div
                        key={n.id}
                        className="flex items-center justify-between rounded-lg border border-dashed border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] opacity-75"
                      >
                        <span className="truncate line-through">{n.title}</span>
                        <span className="ml-2 shrink-0 font-mono text-[10px]">
                          ~{estimateNodeTokens(n)}t saved
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}

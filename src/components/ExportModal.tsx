import { useMemo, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, FileJson, Upload } from 'lucide-react';
import { exportWorkspaceToMarkdown } from '../core/markdownExport.ts';
import { parseWorkspaceJson } from '../core/storage.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportModal({ open, onClose }: ExportModalProps) {
  const workspace = useResearchStore((s) => s.workspace);
  const selectedNodeIds = useResearchStore((s) => s.selectedNodeIds);
  const importWorkspace = useResearchStore((s) => s.importWorkspace);

  const [scope, setScope] = useState<'all' | 'branch'>('all');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const focusNodeId = scope === 'branch' ? selectedNodeIds[0] : undefined;

  const markdown = useMemo(
    () => exportWorkspaceToMarkdown(workspace, { focusNodeId }),
    [workspace, focusNodeId],
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMd = () => {
    const slug = workspace.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    triggerDownload(`${slug || 'branchlens-report'}.md`, markdown, 'text/markdown;charset=utf-8');
  };

  const handleDownloadJson = () => {
    const slug = workspace.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    triggerDownload(
      `${slug || 'branchlens-workspace'}.branchlens.json`,
      JSON.stringify(workspace, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseWorkspaceJson(text);
      importWorkspace(parsed);
      setImportError(null);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import JSON snapshot');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <ModalDialog
      open={open}
      title="Export Research Report & Portable Snapshot"
      subtitle="Export a citation-audited Markdown report with verbatim footnotes, or save/restore your entire local-first canvas."
      onClose={onClose}
      maxWidthClass="max-w-[760px]"
    >
      <div className="space-y-4">
        {/* Scope + Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                scope === 'all'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Entire Canvas ({workspace.nodes.length} nodes)
            </button>
            <button
              type="button"
              disabled={selectedNodeIds.length === 0}
              onClick={() => setScope('branch')}
              className={`rounded-lg px-3 py-1 font-medium transition disabled:opacity-40 ${
                scope === 'branch'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Selected Branch Lineage
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Markdown
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" />
              Download .md
            </button>
          </div>
        </div>

        {/* Live Markdown Preview */}
        <pre className="bl-scroll max-h-[340px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--text-primary)]">
          {markdown}
        </pre>

        {/* Portable JSON Snapshot Import / Export */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 p-3">
          <div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Portable Local-First Workspace (.branchlens.json)
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Share a complete research graph + sources via Git or reload it on another machine.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)]"
            >
              <FileJson className="h-3.5 w-3.5 text-indigo-500" />
              Export JSON
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-elevated)]">
              <Upload className="h-3.5 w-3.5 text-emerald-500" />
              Import JSON
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {importError && (
          <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {importError}
          </p>
        )}
      </div>
    </ModalDialog>
  );
}

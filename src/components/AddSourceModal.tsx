import { useState, type ChangeEvent, type FormEvent } from 'react';
import { FileText, Globe, Loader2, Upload } from 'lucide-react';
import {
  extractArxivId,
  extractPdfText,
  fetchArxivSource,
  fetchWebArticleSource,
} from '../core/importers.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface AddSourceModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddSourceModal({ open, onClose }: AddSourceModalProps) {
  const addSource = useResearchStore((s) => s.addSource);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [url, setUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');
  const [arxivInput, setArxivInput] = useState('');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportNotice(null);

    try {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        setBusyMessage(`Extracting text locally from ${file.name}...`);
        const extracted = await extractPdfText(file);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.pdf$/i, ''));
        }
        if (!tagsText.trim()) {
          setTagsText('PDF');
        }
        setContent(extracted.text);
        setImportNotice(
          extracted.truncated
            ? `Extracted first 35 of ${extracted.pageCount} pages locally in browser.`
            : `Extracted all ${extracted.pageCount} pages locally in browser.`,
        );
      } else {
        const text = await file.text();
        if (!title.trim()) {
          setTitle(file.name.replace(/\.(md|txt|markdown)$/i, ''));
        }
        setContent(text.slice(0, 120000));
        setImportNotice(`Loaded ${file.name} locally.`);
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Failed to extract document text.',
      );
    } finally {
      setBusyMessage(null);
      e.target.value = '';
    }
  };

  const handleRemoteFetch = async () => {
    const raw = arxivInput.trim();
    if (!raw) return;
    setImportError(null);
    setImportNotice(null);

    const isArxiv = extractArxivId(raw) !== null;
    setBusyMessage(
      isArxiv
        ? 'Fetching paper metadata & abstract from arXiv...'
        : 'Fetching clean readable article text from URL...',
    );

    try {
      const imported = isArxiv
        ? await fetchArxivSource(raw)
        : await fetchWebArticleSource(raw);
      setTitle(imported.title);
      setAuthor(imported.author);
      setUrl(imported.url ?? '');
      setTagsText(imported.tags.join(', '));
      setContent(imported.content);
      setImportNotice(
        isArxiv
          ? `Loaded arXiv paper: "${imported.title}"`
          : `Imported web article from ${imported.author}`,
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to fetch remote source.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    addSource({
      title,
      author,
      url,
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      content,
    });
    setTitle('');
    setAuthor('');
    setUrl('');
    setTagsText('');
    setContent('');
    setArxivInput('');
    setImportNotice(null);
    setImportError(null);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      title="Add Local Source Document"
      subtitle="Import a local PDF / Markdown / Text file, fetch an arXiv paper, or paste text. Stored strictly on-device in IndexedDB."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Local File (PDF / MD / TXT) Importer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-indigo-500/40 bg-indigo-500/5 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <FileText className="h-4 w-4 text-indigo-500" />
            <span>
              Extract local <strong className="text-[var(--text-primary)]">.pdf</strong>,{' '}
              <code>.md</code>, or <code>.txt</code> directly in-browser
            </span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-indigo-500">
            <Upload className="h-3.5 w-3.5" />
            Choose File
            <input
              type="file"
              accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>
        </div>

        {/* arXiv OR Web Article Quick Importer */}
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-2">
          <Globe className="ml-1.5 h-4 w-4 shrink-0 text-sky-500" />
          <input
            type="text"
            value={arxivInput}
            onChange={(e) => setArxivInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRemoteFetch();
              }
            }}
            placeholder="Paste arXiv ID (2408.03314) OR any article URL (https://...)"
            aria-label="arXiv paper ID or webpage URL"
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
          />
          <button
            type="button"
            disabled={!arxivInput.trim() || Boolean(busyMessage)}
            onClick={() => void handleRemoteFetch()}
            className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:border-indigo-500/50 disabled:opacity-50"
          >
            Fetch URL / arXiv
          </button>
        </div>

        {busyMessage && (
          <div className="flex items-center gap-2 rounded-lg bg-indigo-500/10 px-3 py-2 text-xs text-indigo-600 dark:text-indigo-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{busyMessage}</span>
          </div>
        )}

        {importNotice && (
          <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {importNotice}
          </p>
        )}

        {importError && (
          <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {importError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="source-title"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Document Title *
            </label>
            <input
              id="source-title"
              required
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., DeepSeek-R1 Technical Report"
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label
              htmlFor="source-author"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Author / Origin
            </label>
            <input
              id="source-author"
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g., Author / Team (2026)"
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="source-url"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Reference URL <span className="text-[var(--text-secondary)]">(optional)</span>
            </label>
            <input
              id="source-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://arxiv.org/abs/..."
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label
              htmlFor="source-tags"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Tags <span className="text-[var(--text-secondary)]">(comma-separated)</span>
            </label>
            <input
              id="source-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Benchmarks, Agents, Memory"
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="source-content"
            className="block text-xs font-medium text-[var(--text-primary)]"
          >
            Source Content *{' '}
            {content.length > 0 && (
              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                ({content.length.toLocaleString()} chars)
              </span>
            )}
          </label>
          <textarea
            id="source-content"
            required
            rows={7}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste paper abstract, benchmark notes, article text, or import a PDF above..."
            className="bl-scroll mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-indigo-500"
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
            disabled={!title.trim() || !content.trim() || Boolean(busyMessage)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            Save Source to Workspace
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Cpu, KeyRound, ShieldCheck } from 'lucide-react';
import type { LLMSettings } from '../core/types.ts';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const PROVIDER_PRESETS = [
  {
    name: 'Local Ollama',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.2',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
  },
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'anthropic/claude-3.7-sonnet',
  },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const settings = useResearchStore((s) => s.settings);
  const updateSettings = useResearchStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<LLMSettings>(settings);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateSettings(draft);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      title="Model & Local-First Runtime Settings"
      subtitle="Run zero-setup offline with built-in BM25 synthesis, or connect directly from your browser to local Ollama / BYOK endpoints."
      onClose={onClose}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setDraft((d) => ({ ...d, mode: 'demo' }))}
            className={`rounded-xl border p-3 text-left transition ${
              draft.mode === 'demo'
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-indigo-500" />
              Built-in Local BM25 Engine
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Zero API key required. Retrieves exact verbatim quotes from your loaded sources and streams branch synthesis locally.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setDraft((d) => ({ ...d, mode: 'openai-compatible' }))}
            className={`rounded-xl border p-3 text-left transition ${
              draft.mode === 'openai-compatible'
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <KeyRound className="h-4 w-4 text-emerald-500" />
              Ollama / BYOK OpenAI-Compatible
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Stream directly from browser to local Ollama, OpenAI, DeepSeek, or OpenRouter with deterministic citation verification.
            </p>
          </button>
        </div>

        {draft.mode === 'openai-compatible' && (
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Quick presets:
              </span>
              {PROVIDER_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      baseUrl: preset.baseUrl,
                      model: preset.model,
                    }))
                  }
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] transition hover:border-indigo-500/60"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="llm-base-url"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                Base URL
              </label>
              <input
                id="llm-base-url"
                type="url"
                required
                value={draft.baseUrl}
                onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value }))}
                placeholder="http://localhost:11434/v1"
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="llm-model"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Model Name
                </label>
                <input
                  id="llm-model"
                  type="text"
                  required
                  value={draft.model}
                  onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
                  placeholder="llama3.2 / gpt-4.1-mini"
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="llm-temp"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  Temperature ({draft.temperature.toFixed(1)})
                </label>
                <input
                  id="llm-temp"
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={draft.temperature}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, temperature: Number(e.target.value) }))
                  }
                  className="mt-2.5 w-full"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="llm-api-key"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                API Key{' '}
                <span className="text-[var(--text-secondary)]">
                  (optional for local Ollama)
                </span>
              </label>
              <input
                id="llm-api-key"
                type="password"
                autoComplete="off"
                value={draft.apiKey}
                onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                placeholder="sk-..."
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-2.5 text-[11px] text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Zero-backend privacy: Your API key is stored strictly in your browser&apos;s{' '}
                <code>localStorage</code> and sent only to the endpoint above. For local Ollama in browsers, ensure{' '}
                <code>OLLAMA_ORIGINS=*</code> is set.
              </span>
            </div>
          </div>
        )}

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
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Save Runtime Settings
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

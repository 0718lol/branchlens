import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useResearchStore } from '../store/useResearchStore.ts';

export function ToastStack() {
  const toasts = useResearchStore((s) => s.toasts);
  const dismissToast = useResearchStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning' || toast.tone === 'error'
              ? AlertTriangle
              : Info;
        const toneStyles =
          toast.tone === 'success'
            ? 'border-emerald-500/40 bg-[var(--bg-surface)] text-emerald-700 dark:text-emerald-300'
            : toast.tone === 'warning'
              ? 'border-amber-500/40 bg-[var(--bg-surface)] text-amber-700 dark:text-amber-300'
              : toast.tone === 'error'
                ? 'border-rose-500/40 bg-[var(--bg-surface)] text-rose-700 dark:text-rose-300'
                : 'border-indigo-500/35 bg-[var(--bg-surface)] text-[var(--text-primary)]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg backdrop-blur ${toneStyles}`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

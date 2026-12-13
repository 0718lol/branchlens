import { useState, type FormEvent } from 'react';
import { Check, Copy, FolderPlus, Layers, Sparkles, Trash2 } from 'lucide-react';
import { useResearchStore } from '../store/useResearchStore.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

export function WorkspaceModal({ open, onClose }: WorkspaceModalProps) {
  const workspaces = useResearchStore((s) => s.workspaces);
  const activeWorkspace = useResearchStore((s) => s.workspace);
  const switchWorkspace = useResearchStore((s) => s.switchWorkspace);
  const createNewWorkspace = useResearchStore((s) => s.createNewWorkspace);
  const renameActiveWorkspace = useResearchStore((s) => s.renameActiveWorkspace);
  const duplicateActiveWorkspace = useResearchStore((s) => s.duplicateActiveWorkspace);
  const deleteWorkspace = useResearchStore((s) => s.deleteWorkspace);

  const [newName, setNewName] = useState('');
  const [renameText, setRenameText] = useState(activeWorkspace.name);

  const handleRename = (e: FormEvent) => {
    e.preventDefault();
    if (!renameText.trim()) return;
    renameActiveWorkspace(renameText);
  };

  return (
    <ModalDialog
      open={open}
      title="Local Workspaces & Research Templates"
      subtitle="All workspaces are stored independently in your browser’s IndexedDB."
      onClose={onClose}
      maxWidthClass="max-w-[660px]"
    >
      <div className="space-y-5">
        {/* Active Workspace Rename + Duplicate */}
        <form
          onSubmit={handleRename}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/50 p-3"
        >
          <input
            type="text"
            value={renameText}
            onChange={(e) => setRenameText(e.target.value)}
            aria-label="Active workspace name"
            className="min-w-[180px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Rename Current
          </button>
          <button
            type="button"
            onClick={() => duplicateActiveWorkspace()}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </button>
        </form>

        {/* Saved Workspaces List */}
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Saved Local Workspaces ({workspaces.length})
          </h2>
          <div className="mt-2 space-y-2">
            {workspaces.map((ws) => {
              const isCurrent = ws.id === activeWorkspace.id;
              return (
                <div
                  key={ws.id}
                  onClick={() => {
                    switchWorkspace(ws.id);
                    setRenameText(ws.name);
                    onClose();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      switchWorkspace(ws.id);
                      onClose();
                    }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
                    isCurrent
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-[var(--border-subtle)] hover:border-indigo-400/50 hover:bg-[var(--bg-surface-elevated)]/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {ws.name}
                      </span>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Check className="h-2.5 w-2.5" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {ws.nodes.length} nodes · {ws.sources.length} sources
                    </p>
                  </div>
                  {workspaces.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${ws.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteWorkspace(ws.id);
                      }}
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Create New Workspace from Blank or Template */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Create New Workspace
          </h2>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Optional custom workspace name..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                createNewWorkspace('blank', newName);
                setNewName('');
                onClose();
              }}
              className="rounded-xl border border-[var(--border-subtle)] p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-500/5"
            >
              <FolderPlus className="h-4 w-4 text-indigo-500" />
              <div className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                Blank Canvas
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Start fresh with your own PDFs & URLs.
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                createNewWorkspace('memory-study', newName);
                setNewName('');
                onClose();
              }}
              className="rounded-xl border border-[var(--border-subtle)] p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-500/5"
            >
              <Sparkles className="h-4 w-4 text-sky-500" />
              <div className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                RAG & Memory Study
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                4 sources · 5 multi-branch nodes.
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                createNewWorkspace('agent-evals', newName);
                setNewName('');
                onClose();
              }}
              className="rounded-xl border border-[var(--border-subtle)] p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-500/5"
            >
              <Layers className="h-4 w-4 text-emerald-500" />
              <div className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                Agent Evals Study
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                pass^k & replay harness template.
              </div>
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}

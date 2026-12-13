import type { LLMSettings, Workspace } from './types.ts';

const DB_NAME = 'branchlens_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspaces';
const LEGACY_ACTIVE_KEY = 'active_workspace';
const LIBRARY_KEY = 'workspace_library_v2';
const LS_FALLBACK_KEY = 'branchlens_library_v2';
const LS_LEGACY_KEY = 'branchlens_workspace_v1';
const SETTINGS_KEY = 'branchlens_llm_settings_v1';

export interface WorkspaceLibrary {
  activeWorkspaceId: string;
  workspaces: Workspace[];
}

export const DEFAULT_LLM_SETTINGS: LLMSettings = {
  mode: 'demo',
  baseUrl: 'http://localhost:11434/v1',
  apiKey: '',
  model: 'llama3.2',
  temperature: 0.2,
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveLibraryLocal(library: WorkspaceLibrary): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(library, LIBRARY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(library));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }
}

export async function loadLibraryLocal(): Promise<WorkspaceLibrary | null> {
  try {
    const db = await openDb();
    const lib = await new Promise<WorkspaceLibrary | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(LIBRARY_KEY);
      req.onsuccess = () => resolve((req.result as WorkspaceLibrary | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });

    if (lib && Array.isArray(lib.workspaces) && lib.workspaces.length > 0) {
      db.close();
      return lib;
    }

    // Seamless migration from v1 single-workspace storage
    const legacy = await new Promise<Workspace | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(LEGACY_ACTIVE_KEY);
      req.onsuccess = () => resolve((req.result as Workspace | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (legacy && legacy.id) {
      return { activeWorkspaceId: legacy.id, workspaces: [legacy] };
    }
  } catch {
    // Fall through to localStorage
  }

  try {
    const rawLib = localStorage.getItem(LS_FALLBACK_KEY);
    if (rawLib) {
      const parsed = JSON.parse(rawLib) as WorkspaceLibrary;
      if (parsed && Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
        return parsed;
      }
    }
    const rawLegacy = localStorage.getItem(LS_LEGACY_KEY);
    if (rawLegacy) {
      const ws = parseWorkspaceJson(rawLegacy);
      return { activeWorkspaceId: ws.id, workspaces: [ws] };
    }
  } catch {
    return null;
  }

  return null;
}

export function loadSettingsLocal(): LLMSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_LLM_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LLMSettings>;
    return {
      mode: parsed.mode === 'openai-compatible' ? 'openai-compatible' : 'demo',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : DEFAULT_LLM_SETTINGS.baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : DEFAULT_LLM_SETTINGS.model,
      temperature:
        typeof parsed.temperature === 'number' && parsed.temperature >= 0 && parsed.temperature <= 1.5
          ? parsed.temperature
          : DEFAULT_LLM_SETTINGS.temperature,
    };
  } catch {
    return DEFAULT_LLM_SETTINGS;
  }
}

export function saveSettingsLocal(settings: LLMSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseWorkspaceJson(jsonText: string): Workspace {
  const parsed: unknown = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid workspace JSON payload');
  }
  const obj = parsed as Partial<Workspace>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.name !== 'string' ||
    !Array.isArray(obj.sources) ||
    !Array.isArray(obj.nodes)
  ) {
    throw new Error('Workspace JSON is missing required fields (id, name, sources, nodes)');
  }
  return {
    id: obj.id,
    name: obj.name,
    description: typeof obj.description === 'string' ? obj.description : '',
    sources: obj.sources,
    nodes: obj.nodes,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

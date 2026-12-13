import type { LLMSettings, Workspace } from './types.ts';

const DB_NAME = 'branchlens_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspaces';
const ACTIVE_KEY = 'active_workspace';
const LS_FALLBACK_KEY = 'branchlens_workspace_v1';
const SETTINGS_KEY = 'branchlens_llm_settings_v1';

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

export async function saveWorkspaceLocal(workspace: Workspace): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(workspace, ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }
}

export async function loadWorkspaceLocal(): Promise<Workspace | null> {
  try {
    const db = await openDb();
    const loaded = await new Promise<Workspace | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
      req.onsuccess = () => resolve((req.result as Workspace | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (loaded) return loaded;
  } catch {
    // Fall through to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    return parseWorkspaceJson(raw);
  } catch {
    return null;
  }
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

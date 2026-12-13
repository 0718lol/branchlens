import { retrievePassages } from './retriever.ts';
import type { LLMSettings, NodeKind, SourceDocument } from './types.ts';

export interface PlannedBranch {
  title: string;
  prompt: string;
  kind: Extract<NodeKind, 'branch' | 'critique'>;
}

export interface AutoResearchPlan {
  rootTitle: string;
  branches: PlannedBranch[];
  synthesisTitle: string;
  synthesisPrompt: string;
}

/**
 * Pure parser for JSON plans returned by an LLM planner.
 * Falls back cleanly if the response contains markdown fences or extra prose.
 */
export function parsePlannerJson(raw: string): PlannedBranch[] | null {
  const cleaned = raw
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end <= start) return null;

  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (!Array.isArray(parsed)) return null;

    const valid: PlannedBranch[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).title === 'string' &&
        typeof (item as Record<string, unknown>).prompt === 'string'
      ) {
        const rec = item as Record<string, unknown>;
        const title = (rec.title as string).trim();
        const prompt = (rec.prompt as string).trim();
        if (!title || !prompt) continue;
        valid.push({
          title: title.slice(0, 80),
          prompt,
          kind: rec.kind === 'critique' ? 'critique' : 'branch',
        });
      }
    }

    return valid.length >= 2 ? valid.slice(0, 3) : null;
  } catch {
    return null;
  }
}

/**
 * Deterministic source-aware decomposition used in offline Demo Mode
 * and as a resilient fallback when a live LLM returns invalid JSON.
 */
export function buildDeterministicPlan(
  goal: string,
  sources: SourceDocument[],
): AutoResearchPlan {
  const cleanGoal = goal.trim();
  const topPassages = retrievePassages(cleanGoal, sources, 3);
  const s1 = topPassages[0];
  const s2 = topPassages[1];
  const s3 = topPassages[2];

  const branches: PlannedBranch[] = [
    {
      title: s1
        ? `Evidence Deep Dive (${s1.shortCode})`
        : 'Core Architecture & Quantitative Evidence',
      prompt: s1
        ? `What concrete mechanisms, metrics, and benchmarks from [${s1.shortCode}] (${s1.sourceTitle}) directly inform: "${cleanGoal}"?`
        : `Break down the core technical mechanisms and quantitative evidence for: "${cleanGoal}"`,
      kind: 'branch',
    },
    {
      title: s2
        ? `Critical Stress-Test (${s2.shortCode})`
        : 'Counter-Evidence & Failure Modes',
      prompt: s2
        ? `Stress-test assumptions, latency/cost ceilings, and edge cases using [${s2.shortCode}] (${s2.sourceTitle}) for: "${cleanGoal}"`
        : `What are the strongest counter-arguments, bottlenecks, and hidden failure modes for: "${cleanGoal}"?`,
      kind: 'critique',
    },
    {
      title: s3
        ? `Implementation & Tradeoffs (${s3.shortCode})`
        : 'Deployment, Privacy & Operational Tradeoffs',
      prompt: s3
        ? `Evaluate practical engineering, privacy, and adoption tradeoffs from [${s3.shortCode}] (${s3.sourceTitle}) for: "${cleanGoal}"`
        : `What practical engineering, deployment, and privacy tradeoffs govern: "${cleanGoal}"?`,
      kind: 'branch',
    },
  ];

  return {
    rootTitle: cleanGoal.length > 64 ? `${cleanGoal.slice(0, 61)}...` : cleanGoal,
    branches,
    synthesisTitle: 'Synthesized Recommendation & Decision Blueprint',
    synthesisPrompt: `Reconcile all three parallel research branches above into a unified, evidence-backed recommendation answering: "${cleanGoal}"`,
  };
}

/**
 * Planner step for the Planner -> Parallel Workers -> Synthesizer multi-agent loop.
 */
export async function planAutoResearch(
  goal: string,
  sources: SourceDocument[],
  settings: LLMSettings,
  signal?: AbortSignal,
): Promise<AutoResearchPlan> {
  const fallback = buildDeterministicPlan(goal, sources);
  if (settings.mode !== 'openai-compatible') {
    return fallback;
  }

  try {
    const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (settings.apiKey.trim()) {
      headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
    }

    const sourceList = sources
      .map((s) => `- [${s.shortCode}] ${s.title} (${s.tags.join(', ')})`)
      .join('\n');

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        model: settings.model,
        temperature: 0.2,
        stream: false,
        messages: [
          {
            role: 'system',
            content: `You are a research planner. Decompose the user's research goal into exactly 3 distinct, non-overlapping sub-questions for parallel investigation (2 "branch" and 1 "critique"). Return ONLY a JSON array of 3 objects: [{"title":"short title","prompt":"focused question","kind":"branch"|"critique"}].\n\nAvailable sources:\n${sourceList || '(none)'}`,
          },
          { role: 'user', content: goal },
        ],
      }),
    });

    if (!response.ok) return fallback;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? '';
    const parsed = parsePlannerJson(content);
    if (!parsed) return fallback;

    return {
      ...fallback,
      branches: parsed,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return fallback;
  }
}

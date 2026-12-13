import { parseStructuredResponse, verifyCitations } from './citations.ts';
import { retrievePassages } from './retriever.ts';
import type {
  Citation,
  LLMSettings,
  NodeKind,
  RawCitationInput,
  ResearchNode,
  SourceDocument,
} from './types.ts';

export interface GenerateResearchInput {
  prompt: string;
  kind: NodeKind;
  lineage: ResearchNode[];
  sources: SourceDocument[];
  settings: LLMSettings;
  signal?: AbortSignal;
  onToken?: (accumulatedAnswer: string) => void;
}

export interface GenerateResearchResult {
  answer: string;
  citations: Citation[];
  modelUsed: string;
}

/**
 * Pure SSE line parser for OpenAI-compatible chat completion streams.
 * Exported for unit testing.
 */
export function parseSseDeltaLine(line: string): { content?: string; done?: boolean } {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) return {};
  const payload = trimmed.slice(5).trim();
  if (payload === '[DONE]') return { done: true };

  try {
    const json = JSON.parse(payload) as {
      choices?: Array<{ delta?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.delta?.content;
    if (typeof content === 'string') {
      return { content };
    }
    return {};
  } catch {
    return {};
  }
}

function buildSystemPrompt(sources: SourceDocument[]): string {
  const sourceBlocks = sources
    .map(
      (s) =>
        `[${s.shortCode}] Title: ${s.title} (${s.author})\n"""\n${s.content}\n"""`,
    )
    .join('\n\n');

  return `You are BranchLens, a rigorous deep-research AI assistant working inside a multi-branch research canvas.

CRITICAL GROUNDING RULES:
1. Answer clearly and concisely using Markdown bullet points when helpful.
2. Refer to sources inline using their bracketed code, e.g. [S1], [S2].
3. At the VERY END of your response, append a fenced \`\`\`citations code block containing a valid JSON array of 2 to 4 objects:
   [{"sourceId":"S1","claim":"short claim summary","quote":"EXACT verbatim substring copied word-for-word from [S1]"}]
4. Every "quote" MUST be copied verbatim from the source text below so the deterministic client verifier can highlight its exact offsets. Never fabricate quotes.

WORKSPACE SOURCES:
${sourceBlocks || '(No sources loaded yet — answer based on lineage and state that no source corpus is attached.)'}`;
}

function buildMessages(
  prompt: string,
  kind: NodeKind,
  lineage: ResearchNode[],
  sources: SourceDocument[],
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: buildSystemPrompt(sources) },
  ];

  for (const ancestor of lineage) {
    messages.push({ role: 'user', content: `[${ancestor.title}] ${ancestor.prompt}` });
    messages.push({ role: 'assistant', content: ancestor.answer });
  }

  let framing = prompt;
  if (kind === 'critique') {
    framing = `Challenge and stress-test the prior branch conclusions with counter-evidence and hidden failure modes: ${prompt}`;
  } else if (kind === 'synthesis') {
    framing = `Synthesize and reconcile the insights across all merged parent branches above into an actionable recommendation: ${prompt}`;
  }

  messages.push({ role: 'user', content: framing });
  return messages;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

/**
 * Built-in Zero-API-Key Local BM25 Research Engine.
 * Retrieves top verbatim passages from workspace sources (including user-added sources),
 * synthesizes a branch-aware response, and streams it token-by-token so anyone can
 * test branching, critique, synthesis, and exact quote highlighting with zero setup.
 */
async function runDemoEngine(input: GenerateResearchInput): Promise<GenerateResearchResult> {
  const { prompt, kind, lineage, sources, signal, onToken } = input;
  const lineageContext = lineage.map((n) => `${n.title} ${n.prompt}`).join(' ');
  const passages = retrievePassages(`${prompt} ${lineageContext}`, sources, 3);

  const rawCitations: RawCitationInput[] = passages.map((p, idx) => ({
    sourceId: p.sourceId,
    quote: p.text,
    claim: `Evidence #${idx + 1} from ${p.shortCode}`,
  }));

  let draft = '';

  if (passages.length === 0) {
    draft = `No source documents are currently loaded in this workspace. Add a paper excerpt, article, or note via **+ Add Source** in the left panel, then re-run this branch to get verbatim-grounded citations.\n\n*Query recorded:* "${prompt}"`;
  } else if (kind === 'critique') {
    const p1 = passages[0];
    const p2 = passages[1] ?? passages[0];
    draft = [
      `### Critical Stress-Test & Counter-Evidence`,
      ``,
      `Examining **"${prompt}"** against the loaded corpus reveals key tradeoffs often glossed over in linear summaries:`,
      ``,
      `- **Primary bottleneck ([${p1.shortCode}])** — ${p1.text}`,
      `- **Operational constraint ([${p2.shortCode}])** — ${p2.text}`,
      ``,
      `**Takeaway:** Before committing to the parent branch's assumption, validate tail latency, cost-per-query at scale, and failure recovery under noisy inputs.`,
    ].join('\n');
  } else if (kind === 'synthesis') {
    const parentTitles = lineage.slice(-3).map((n) => `**${n.title}**`).join(', ');
    const bullets = passages.map(
      (p) => `- **From [${p.shortCode}] (${p.sourceTitle}):** ${p.text}`,
    );
    draft = [
      `### Cross-Branch Synthesis`,
      ``,
      `Reconciling insights across ${parentTitles || 'the active branches'} for **"${prompt}"**:`,
      ``,
      ...bullets,
      ``,
      `**Unified Recommendation:** Combine the strongest evidence across branches—use deterministic verification for high-stakes claims and isolate exploration context per branch rather than cramming everything into a single linear thread.`,
    ].join('\n');
  } else {
    const bullets = passages.map(
      (p) => `- **[${p.shortCode}] ${p.sourceTitle}:** ${p.text}`,
    );
    const lineageNote =
      lineage.length > 0
        ? `Building on isolated ancestor context (${lineage.map((n) => n.title).join(' → ')}), `
        : '';
    draft = [
      `${lineageNote}here is the source-grounded analysis for **"${prompt}"**:`,
      ``,
      ...bullets,
      ``,
      `> *Tip: Click any citation badge below to jump directly to the highlighted verbatim span inside the Source Inspector.*`,
    ].join('\n');
  }

  // Stream smoothly in small word chunks so UX matches live SSE streaming
  const tokens = draft.split(/(\s+)/);
  let accumulated = '';
  for (let i = 0; i < tokens.length; i += 3) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    accumulated += tokens.slice(i, i + 3).join('');
    onToken?.(accumulated);
    await sleep(18, signal);
  }

  const verified = verifyCitations(rawCitations, sources, 'demo');
  return {
    answer: draft,
    citations: verified,
    modelUsed: 'branchlens-local-bm25 (demo)',
  };
}

/**
 * Direct browser streaming client for any OpenAI-compatible endpoint
 * (OpenAI, DeepSeek, OpenRouter, Groq, or local Ollama at http://localhost:11434/v1).
 */
async function runOpenAICompatible(
  input: GenerateResearchInput,
): Promise<GenerateResearchResult> {
  const { prompt, kind, lineage, sources, settings, signal, onToken } = input;
  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: settings.model,
      temperature: settings.temperature,
      stream: true,
      messages: buildMessages(prompt, kind, lineage, sources),
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(`LLM request failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable from endpoint.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const parsed = parseSseDeltaLine(line);
      if (parsed.done) break;
      if (parsed.content) {
        fullText += parsed.content;
        // Hide trailing partial ```citations block during live streaming
        const visible = fullText.replace(/```citations[\s\S]*$/i, '').trimEnd();
        onToken?.(visible);
      }
    }
  }

  const { answer, rawCitations } = parseStructuredResponse(fullText);
  const verified = verifyCitations(rawCitations, sources, 'llm');

  return {
    answer: answer || fullText.trim(),
    citations: verified,
    modelUsed: settings.model,
  };
}

export async function generateResearchNode(
  input: GenerateResearchInput,
): Promise<GenerateResearchResult> {
  if (input.settings.mode === 'openai-compatible') {
    return runOpenAICompatible(input);
  }
  return runDemoEngine(input);
}

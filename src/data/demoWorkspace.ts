import { verifyCitations } from '../core/citations.ts';
import { computeDagLayout } from '../core/dag.ts';
import type { ResearchNode, SourceDocument, Workspace } from '../core/types.ts';

const DEMO_SOURCES: SourceDocument[] = [
  {
    id: 'src-kv-cache',
    shortCode: 'S1',
    title: 'Long-Context Inference Economics & KV-Cache Scaling',
    author: 'Chen et al. · Systems ML Benchmark (2025)',
    url: 'https://arxiv.org/abs/2501.00001',
    tags: ['Long-Context', 'KV-Cache', 'Latency', 'Cost'],
    addedAt: '2026-12-01T10:00:00.000Z',
    content: `Modern 1M-token context windows dramatically simplify document ingestion, eliminating brittle chunking pipelines for single-document Q&A. However, prefill compute scales super-linearly with sequence length on uncached turns, and KV-cache memory grows linearly with every retained token across layers.

In our production replay across 12,000 multi-turn research sessions, passing 128k uncached tokens per turn increased time-to-first-token (TTFT) by 6.4x compared to a 6k-token curated context, even with FlashAttention-3 enabled. Prompt prefix caching cuts repeated input token bills by up to 75% when the shared document prefix remains immutable for at least 5 minutes.

Crucially, "context rot" remains measurable beyond 64k tokens: when five conflicting financial tables were placed in the middle 40% of a 200k prompt, multi-hop synthesis accuracy dropped from 89.2% to 68.7% due to attention dilution across distracting paragraphs.`,
  },
  {
    id: 'src-hybrid-rag',
    shortCode: 'S2',
    title: 'Hybrid Retrieval & Verbatim Grounding in Deep Research Agents',
    author: 'Patel & Lindholm · IR & Agents Workshop (2025)',
    url: 'https://arxiv.org/abs/2503.00042',
    tags: ['RAG', 'BM25', 'Reranking', 'Citations'],
    addedAt: '2026-12-01T10:05:00.000Z',
    content: `Pure dense vector search frequently misses exact identifiers, error codes, chemical formulas, and numerical constraints. Combining BM25 lexical scoring with dense embeddings via Reciprocal Rank Fusion (RRF) lifted top-5 recall from 74.1% to 91.6% on technical corpora.

Adding a lightweight cross-encoder reranker over the top 25 candidates adds only 48ms median latency while filtering out 61% of topically similar but non-evidential chunks before they ever reach the LLM prompt.

For high-trust research workflows, post-generation deterministic citation verification is far more reliable than asking a model to self-grade faithfulness. Verifying exact or normalized character offsets against the original source text catches 94% of subtly paraphrased or fabricated citations at near-zero compute cost.`,
  },
  {
    id: 'src-branch-memory',
    shortCode: 'S3',
    title: 'DAG Context Isolation vs. Linear Chat Threads for Complex Synthesis',
    author: 'Kowalski et al. · Human-AI Sensemaking Lab (2026)',
    url: 'https://arxiv.org/abs/2602.00118',
    tags: ['UX', 'Branching', 'DAG', 'Context Pollution'],
    addedAt: '2026-12-01T10:10:00.000Z',
    content: `Linear chat interfaces force exploratory research into a single chronological transcript. Once a user explores a dead-end hypothesis or asks a side question, those abandoned tokens remain permanently in the conversation history, biasing subsequent generations—a phenomenon we term "sibling context pollution."

In a controlled study of 48 engineers comparing linear chat against a branchable DAG canvas, participants using isolated branch lineages completed multi-source architecture comparisons 37% faster and produced 2.1x fewer contradictory recommendations.

Explicit merge nodes (multi-parent synthesis) let researchers deliberately reconcile competing hypotheses only after each branch has been stress-tested independently with source evidence.`,
  },
  {
    id: 'src-agent-memory',
    shortCode: 'S4',
    title: 'Episodic & Local-First Memory Architectures for Personal Research',
    author: 'Nakamura · Local-First AI Engineering Notes (2026)',
    url: 'https://localfirst-ai.dev/episodic-memory',
    tags: ['Local-First', 'Privacy', 'IndexedDB', 'Ollama'],
    addedAt: '2026-12-01T10:15:00.000Z',
    content: `Enterprise researchers and security-conscious developers routinely hesitate to upload proprietary specs, draft papers, or internal benchmarks into hosted cloud chat platforms. Storing research graphs locally in browser IndexedDB with portable JSON snapshots keeps sensitive corpora on-device by default.

Paired with an OpenAI-compatible local runtime such as Ollama or vLLM, a zero-backend static web application can execute full multi-step research loops with zero server infrastructure and zero data leaving the local machine.

When cloud frontier models are needed for final synthesis, sending only retrieved verbatim snippets and isolated branch ancestors reduces external token exposure by over 82% compared to uploading entire raw document folders.`,
  },
];

export function createDemoWorkspace(): Workspace {
  const rawNodes: Omit<ResearchNode, 'position'>[] = [
    {
      id: 'node-root',
      kind: 'root',
      title: 'Architecture Tradeoff: Long-Context vs. RAG vs. Branched Memory',
      prompt:
        'How should a 2026 AI deep-research workbench balance long-context windows, hybrid RAG, and branching context isolation?',
      answer: `Designing a trustworthy deep-research tool is no longer a binary choice between "stuff everything into 1M context" and "classic vector RAG":

- **Long-context windows** shine for rapid single-document ingestion, especially when prompt prefix caching lowers repeat costs **[S1]**.
- **Hybrid lexical + dense retrieval** remains essential for precision recall on technical identifiers and keeping prompts compact **[S2]**.
- **Branchable DAG context isolation** prevents dead-end explorations from contaminating later synthesis **[S3]**.

Explore the three branches below to stress-test **economics & accuracy**, **retrieval & grounding**, and **local-first privacy**, then inspect the **Cross-Branch Synthesis** node at the bottom.`,
      parentIds: [],
      model: 'gpt-4.1-mini · verified',
      status: 'idle',
      createdAt: '2026-12-10T09:00:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-kv-cache',
            claim: 'Prompt prefix caching cuts repeat input bills by up to 75%',
            quote:
              'Prompt prefix caching cuts repeated input token bills by up to 75% when the shared document prefix remains immutable for at least 5 minutes.',
          },
          {
            sourceId: 'src-branch-memory',
            claim: 'Linear threads suffer from sibling context pollution',
            quote:
              'Once a user explores a dead-end hypothesis or asks a side question, those abandoned tokens remain permanently in the conversation history, biasing subsequent generations—a phenomenon we term "sibling context pollution."',
          },
        ],
        DEMO_SOURCES,
        'root',
      ),
    },
    {
      id: 'node-branch-kv',
      kind: 'branch',
      title: 'Branch A: Long-Context Latency & Context Rot',
      prompt:
        'What are the concrete latency and accuracy ceilings of stuffing 128k–200k tokens directly into every turn?',
      answer: `Even with FlashAttention-3 and aggressive prefix caching, brute-force long-context prompts hit two hard ceilings in interactive research:

- **Interactive latency penalty:** Passing 128k uncached tokens increases TTFT by **6.4x** relative to a curated 6k context **[S1]**.
- **Attention dilution ("context rot"):** Multi-hop accuracy fell from **89.2% to 68.7%** when conflicting tables sat in the middle 40% of a 200k prompt **[S1]**.

**Implication:** Keep active turn contexts tight and focused per branch instead of dumping every source into every prompt.`,
      parentIds: ['node-root'],
      model: 'gpt-4.1-mini · verified',
      status: 'idle',
      createdAt: '2026-12-10T09:04:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-kv-cache',
            claim: '128k uncached tokens increase TTFT by 6.4x',
            quote:
              'passing 128k uncached tokens per turn increased time-to-first-token (TTFT) by 6.4x compared to a 6k-token curated context, even with FlashAttention-3 enabled.',
          },
          {
            sourceId: 'src-kv-cache',
            claim: 'Multi-hop synthesis drops from 89.2% to 68.7% under context rot',
            quote:
              'when five conflicting financial tables were placed in the middle 40% of a 200k prompt, multi-hop synthesis accuracy dropped from 89.2% to 68.7% due to attention dilution across distracting paragraphs.',
          },
        ],
        DEMO_SOURCES,
        'kv',
      ),
    },
    {
      id: 'node-branch-rag',
      kind: 'branch',
      title: 'Branch B: Hybrid BM25 + Deterministic Verification',
      prompt:
        'How do we achieve high recall AND prevent fabricated citations without adding heavy LLM-as-a-judge latency?',
      answer: `Two lightweight engineering techniques solve both recall and citation trust:

- **Hybrid RRF Retrieval:** Combining BM25 lexical matching with dense retrieval boosts top-5 technical recall from **74.1% to 91.6%** **[S2]**.
- **Deterministic Offset Verification:** Rather than asking an LLM to grade its own honesty, matching exact/normalized character spans locally catches **94%** of subtly altered or fabricated quotes at near-zero cost **[S2]**.

Click any citation pill here to see the exact span highlighted live in the Source Inspector.`,
      parentIds: ['node-root'],
      model: 'claude-3.7-sonnet · verified',
      status: 'idle',
      createdAt: '2026-12-10T09:06:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-hybrid-rag',
            claim: 'BM25 + dense RRF lifts top-5 recall from 74.1% to 91.6%',
            quote:
              'Combining BM25 lexical scoring with dense embeddings via Reciprocal Rank Fusion (RRF) lifted top-5 recall from 74.1% to 91.6% on technical corpora.',
          },
          {
            sourceId: 'src-hybrid-rag',
            claim: 'Deterministic offset verification catches 94% of altered quotes',
            quote:
              'Verifying exact or normalized character offsets against the original source text catches 94% of subtly paraphrased or fabricated citations at near-zero compute cost.',
          },
        ],
        DEMO_SOURCES,
        'rag',
      ),
    },
    {
      id: 'node-branch-critique',
      kind: 'critique',
      title: 'Branch C (Critique): Privacy & Local-First Constraints',
      prompt:
        'Why do researchers reject hosted AI research tools, and what happens if we run zero-backend locally?',
      answer: `Even the best cloud retrieval pipeline fails enterprise adoption if users cannot legally upload raw specs or unpublished papers:

- **On-device storage:** Persisting graphs in browser IndexedDB with portable JSON snapshots keeps proprietary corpora local by default **[S4]**.
- **Minimal external exposure:** Even when calling a frontier cloud API for final synthesis, sending only retrieved snippets and isolated ancestors cuts external token exposure by **over 82%** **[S4]**.`,
      parentIds: ['node-root'],
      model: 'ollama/llama3.2 · local',
      status: 'idle',
      createdAt: '2026-12-10T09:09:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-agent-memory',
            claim: 'IndexedDB + portable JSON keeps sensitive corpora on-device',
            quote:
              'Storing research graphs locally in browser IndexedDB with portable JSON snapshots keeps sensitive corpora on-device by default.',
          },
          {
            sourceId: 'src-agent-memory',
            claim: 'Isolated retrieval reduces external token exposure by over 82%',
            quote:
              'sending only retrieved verbatim snippets and isolated branch ancestors reduces external token exposure by over 82% compared to uploading entire raw document folders.',
          },
        ],
        DEMO_SOURCES,
        'privacy',
      ),
    },
    {
      id: 'node-synthesis',
      kind: 'synthesis',
      title: 'Synthesis: Recommended Blueprint for BranchLens',
      prompt:
        'Reconcile Branches A, B, and C into a concrete production architecture for a local-first deep-research canvas.',
      answer: `Merging all three branches yields a clear, high-leverage architecture:

1. **Isolated DAG Lineages (from A & S3):** Pass only ancestor nodes on the active path—eliminating sibling context pollution and avoiding 128k-token context rot **[S1]** **[S3]**.
2. **Client-Side Hybrid Retrieval + Deterministic Verifier (from B):** Retrieve exact verbatim spans locally and verify every citation offset before rendering trust badges **[S2]**.
3. **Local-First BYOK / Ollama Runtime (from C):** Keep sources in IndexedDB, stream directly to Ollama or OpenAI-compatible APIs, and export verified Markdown reports in one click **[S4]**.`,
      parentIds: ['node-branch-kv', 'node-branch-rag', 'node-branch-critique'],
      model: 'synthesis · multi-parent',
      status: 'idle',
      createdAt: '2026-12-10T09:14:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-branch-memory',
            claim: 'Isolated branch lineages speed up comparisons by 37% with 2.1x fewer contradictions',
            quote:
              'participants using isolated branch lineages completed multi-source architecture comparisons 37% faster and produced 2.1x fewer contradictory recommendations.',
          },
          {
            sourceId: 'src-hybrid-rag',
            claim: 'Reranking adds only 48ms while filtering 61% of non-evidential chunks',
            quote:
              'Adding a lightweight cross-encoder reranker over the top 25 candidates adds only 48ms median latency while filtering out 61% of topically similar but non-evidential chunks',
          },
          {
            sourceId: 'src-agent-memory',
            claim: 'Zero-backend static web app + local runtime needs zero server infra',
            quote:
              'a zero-backend static web application can execute full multi-step research loops with zero server infrastructure and zero data leaving the local machine.',
          },
        ],
        DEMO_SOURCES,
        'synth',
      ),
    },
  ];

  const nodesWithPlaceholderPos: ResearchNode[] = rawNodes.map((n) => ({
    ...n,
    position: { x: 0, y: 0 },
  }));

  const laidOutNodes = computeDagLayout(nodesWithPlaceholderPos);

  return {
    id: 'ws-demo-2026',
    name: 'Long-Context vs. RAG vs. Branched Memory (2026)',
    description:
      'Interactive workspace comparing KV-cache economics, hybrid retrieval verification, and DAG context isolation.',
    sources: DEMO_SOURCES,
    nodes: laidOutNodes,
    updatedAt: '2026-12-10T09:15:00.000Z',
  };
}

export function createAgentEvalTemplate(): Workspace {
  const sources: SourceDocument[] = [
    {
      id: 'src-eval-1',
      shortCode: 'S1',
      title: 'Deterministic Trajectory Evals for Tool-Using Agents',
      author: 'Zhang & Alvarez · Applied Evals Lab (2026)',
      url: 'https://arxiv.org/abs/2601.00412',
      tags: ['Evals', 'Agents', 'Pass@k'],
      addedAt: '2026-12-11T08:00:00.000Z',
      content: `Evaluating multi-step tool-calling agents solely on final text output hides catastrophic intermediate failures. In our audit of 3,400 production runs, 29% of "passing" final answers triggered redundant or destructive tool loops before recovering.

Reporting pass^k (reliability across k consecutive trials) instead of pass@k exposed a sharp reliability cliff: models scoring 84% on pass@1 dropped to 41% on pass^5 under realistic API jitter and partial schema changes.

Deterministic state-assertion graders (checking final database rows, git diffs, or JSON schema invariants) achieved 0.99 inter-run reproducibility at 120x lower cost than LLM-as-a-judge rubrics.`,
    },
    {
      id: 'src-eval-2',
      shortCode: 'S2',
      title: 'Prompt Regression & Sandboxed Replay Harness Design',
      author: 'Okafor · Production AI Reliability Notes (2026)',
      tags: ['Regression', 'Sandbox', 'CI/CD'],
      addedAt: '2026-12-11T08:05:00.000Z',
      content: `Unversioned prompt edits are the number-one cause of silent quality regressions in AI applications. Gating every pull request on a curated 60-case golden dataset with recorded tool stubs keeps CI evaluation runs under 90 seconds.

Time-travel step replay—freezing steps 1 through N-1 and re-executing only step N with an updated system prompt—reduces iteration latency by 4.8x and cuts debugging token burn by 71%.`,
    },
  ];

  const rawNodes: Omit<ResearchNode, 'position'>[] = [
    {
      id: 'eval-root',
      kind: 'root',
      title: 'Designing a Reliable AI Agent Evaluation Pipeline',
      prompt: 'How should an engineering team grade multi-step tool agents in CI without flaky or expensive LLM judges?',
      answer: `Production agent reliability requires grading **execution trajectories and end-state invariants**, not just final prose:

- **Avoid single-shot pass@1 illusions:** Measure \`pass^k\` consistency—models at 84% pass@1 fell to **41% on pass^5** under realistic jitter **[S1]**.
- **Prefer deterministic graders:** Checking final state invariants delivers **0.99 reproducibility at 120x lower cost** than LLM judges **[S1]**.
- **Fast PR gating:** A 60-case golden suite with recorded tool stubs runs in **under 90 seconds** in CI **[S2]**.`,
      parentIds: [],
      model: 'gpt-4.1-mini · verified',
      status: 'idle',
      createdAt: '2026-12-11T08:10:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-eval-1',
            claim: 'pass^5 drops from 84% to 41% under jitter',
            quote:
              'models scoring 84% on pass@1 dropped to 41% on pass^5 under realistic API jitter and partial schema changes.',
          },
          {
            sourceId: 'src-eval-2',
            claim: '60-case golden dataset runs under 90 seconds in CI',
            quote:
              'Gating every pull request on a curated 60-case golden dataset with recorded tool stubs keeps CI evaluation runs under 90 seconds.',
          },
        ],
        sources,
        'eval-root',
      ),
    },
    {
      id: 'eval-branch-replay',
      kind: 'branch',
      title: 'Step-Level Replay & Debugging Economics',
      prompt: 'How do teams iterate rapidly when step 6 of a 10-step agent trace fails?',
      answer: `Re-running entire multi-step trajectories from scratch burns tokens and wastes engineer time:

- **Time-travel step replay** freezes steps \`1..N-1\` and re-executes only step \`N\`, cutting iteration latency by **4.8x** and token burn by **71%** **[S2]**.
- **Hidden loop detection:** Auditing full trajectories catches the **29%** of passing runs that silently executed redundant or destructive tool loops **[S1]**.`,
      parentIds: ['eval-root'],
      model: 'claude-3.7-sonnet · verified',
      status: 'idle',
      createdAt: '2026-12-11T08:14:00.000Z',
      citations: verifyCitations(
        [
          {
            sourceId: 'src-eval-2',
            claim: 'Step replay cuts latency 4.8x and token burn 71%',
            quote:
              'Time-travel step replay—freezing steps 1 through N-1 and re-executing only step N with an updated system prompt—reduces iteration latency by 4.8x and cuts debugging token burn by 71%.',
          },
          {
            sourceId: 'src-eval-1',
            claim: '29% of passing answers hid redundant/destructive tool loops',
            quote:
              '29% of "passing" final answers triggered redundant or destructive tool loops before recovering.',
          },
        ],
        sources,
        'eval-replay',
      ),
    },
  ];

  const laidOut = computeDagLayout(rawNodes.map((n) => ({ ...n, position: { x: 0, y: 0 } })));

  return {
    id: 'ws-agent-evals',
    name: 'AI Agent Evaluation & CI Harness Study',
    description:
      'Starter workspace exploring pass^k reliability, deterministic graders, and step-level replay harnesses.',
    sources,
    nodes: laidOut,
    updatedAt: '2026-12-11T08:15:00.000Z',
  };
}

export function createBlankWorkspace(name = 'Untitled Research Canvas'): Workspace {
  return {
    id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    description: 'Local-first research workspace. Add PDFs, arXiv papers, web articles, or notes to begin.',
    sources: [],
    nodes: [],
    updatedAt: new Date().toISOString(),
  };
}

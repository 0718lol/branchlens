# RFC-001: BranchLens — Local-First Multi-Branch AI Research Canvas

- **Status:** Implemented (v0.1 MVP)
- **Category:** AI Product Architecture / Frontend Systems / Verifiable RAG

## 1. Problem Statement

Linear chat interfaces break down during deep multi-source research for three structural reasons:

1. **Sibling Context Pollution:** Exploring a dead-end hypothesis or side comparison leaves abandoned turns inside the single chat transcript, biasing subsequent generations and inflating token costs.
2. **Unverifiable Citations:** LLMs routinely paraphrase or fabricate inline references (`[1]`), forcing researchers to manually `Cmd+F` across five papers to verify whether a claim is real.
3. **Privacy & Deployment Friction:** Hosted cloud research tools require accounts, API proxies, and uploading proprietary specs or unpublished drafts to third-party servers.

## 2. Core Architectural Decisions

### 2.1 Directed Acyclic Graph (DAG) Context Isolation (`src/core/dag.ts`)

Instead of a flat `messages[]` array, a BranchLens workspace models inquiries as a DAG $G = (V, E)$ where each node $v \in V$ stores `parentIds: string[]`.

- **Single-Parent Branch / Critique:** When branching from node $u$, `getAncestryLineage([u], nodes)` computes the topological ancestor chain from root(s) to $u$. Sibling branches $w \notin \text{Ancestors}(u)$ are **strictly excluded** from the LLM prompt window.
- **Multi-Parent Synthesis:** Selecting $k \ge 2$ nodes creates a convergence node whose prompt receives the deduplicated topological union of all selected ancestors, enabling explicit cross-branch reconciliation.
- **Zero-Dependency Layered Layout:** `computeDagLayout` assigns depth layers via longest-path topological depth and orders nodes per layer by mean parent $x$-coordinate to reduce edge crossings without pulling in heavy graph layout WASM binaries.

### 2.2 Deterministic 3-Tier Citation Grounding Engine (`src/core/citations.ts`)

Rather than trusting an LLM to self-grade faithfulness (slow, expensive, non-deterministic), BranchLens verifies every emitted citation locally in the browser against the exact `SourceDocument.content`:

| Tier | Method | Result Status | Character Offset Guarantee |
| :--- | :--- | :--- | :--- |
| **Tier 1** | Exact substring match (`indexOf`) | `exact` (`score: 1.0`) | Exact `[start, end]` slice |
| **Tier 2** | Normalized case/whitespace/smart-quote match with character index map | `fuzzy` (`score: 0.92`) | Exact original `[start, end]` slice |
| **Tier 3** | Sentence-level English + CJK token Jaccard overlap ($\ge 0.52$) | `fuzzy` (`score: 0.52–0.91`) | Best matching sentence span |
| **Miss** | Below threshold or unknown `sourceId` | `unverified` (`score < 0.52`) | `-1` (visually flagged in rose/red) |

When a user clicks any citation pill (`[S1 · Exact]`), the Source Inspector slices the document at `[startOffset, endOffset]`, renders a semantic `<mark>`, and scrolls directly to the verified verbatim text.

### 2.3 Zero-Backend Dual-Engine Streaming Runtime (`src/core/llmClient.ts`, `src/core/retriever.ts`)

To make the open-source demo immediately interactive on static hosting (GitHub Pages / Vercel) with **zero API key friction**:

1. **Built-in Local BM25 Demo Engine:** Tokenizes mixed English + CJK text, splits loaded sources into sentence-aligned spans with exact offsets, scores passages via BM25, and streams grounded branch/critique/synthesis responses locally.
2. **Direct Browser SSE Client (Ollama / BYOK):** Streams directly to `POST {baseUrl}/chat/completions` using `fetch` + `ReadableStream` + `AbortController`, parsing OpenAI-compatible SSE deltas while stripping the trailing ` ```citations ` JSON payload during live rendering and verifying it on stream completion.

### 2.4 Local-First Storage & Portability (`src/core/storage.ts`)

- Active workspaces persist automatically to browser **IndexedDB** (`branchlens_db`) with automatic fallback to `localStorage`.
- API keys live exclusively in browser `localStorage` and are never proxied through a backend.
- Workspaces export to both **citation-audited Markdown reports** (with inline footnotes and provenance audit table) and **portable `.branchlens.json` snapshots**.

## 3. Non-Goals (v0.1) & Future Roadmap

- **PDF Binary Extraction:** v0.1 focuses on pasted text and `.md`/`.txt` uploads; v0.2 will add optional client-side `pdf.js` extraction inside a Web Worker.
- **Embeddings / Hybrid RRF in Browser:** v0.2 can pair the existing BM25 retriever with WebGPU/ONNX quantized embeddings (`@huggingface/transformers`) via Reciprocal Rank Fusion.
- **CRDT Multiplayer Sync:** Keeping the graph serializable as normalized nodes + sources prepares the schema for optional Yjs/Automerge local-first sync.

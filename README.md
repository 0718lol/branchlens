# BranchLens

**Local-first multi-branch AI deep research canvas with deterministic verbatim citation provenance.**

[![CI](https://github.com/0718lol/branchlens/actions/workflows/ci.yml/badge.svg)](https://github.com/0718lol/branchlens/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-4f46e5)](https://0718lol.github.io/branchlens/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)

[Live Interactive Demo (Zero API Key)](https://0718lol.github.io/branchlens/?theme=dark) · [简体中文](./README.zh-CN.md) · [Architecture RFC](./docs/RFC-001-architecture.md) · [Launch & Interview Kit](./docs/LAUNCH_AND_INTERVIEW_KIT.md)

<p align="center">
  <a href="https://0718lol.github.io/branchlens/?theme=dark">
    <img src="./docs/assets/branchlens-hero.png" alt="BranchLens Local-First Multi-Branch AI Research IDE" width="100%" />
  </a>
</p>

---

### Why BranchLens?

Linear chat boxes break down the moment you compare multiple papers, stress-test competing hypotheses, or audit where an AI claim actually came from:

- **⚡ Auto-Research Multi-Agent DAG Loop** — Enter a research goal and watch **Planner → 3 Parallel Workers → Synthesizer** autonomously decompose, stream 3 isolated angles simultaneously, and converge into a citation-audited recommendation right on the canvas.
- **⚖️ Side-by-Side Branch Comparison & Evidence Matrix** — Select any 2 branches to inspect side-by-side claims, token savings, grounding scores, and a **Shared Consensus vs. Blind-Spot Citation Matrix**.
- **DAG Context Isolation (Zero Sibling Pollution)** — Fork any node into parallel **Branch**, **Critique**, or **Fork ×2 Parallel Compare** explorations. Each branch inherits *only* its isolated ancestor lineage in the DAG.
- **Side-by-Side Parallel Fork (`Fork ×2`)** — Stream a **Supporting Deep Dive** and a **Critical Counter-Analysis** (or two different LLM models!) concurrently side-by-side from the exact same parent context.
- **Multi-Parent Synthesis** — Check 2+ independent branches and click **Synthesize Selected** to converge findings into a single cross-referenced recommendation node.
- **Deterministic 3-Tier Citation Provenance** — Every citation pill (`[S1 · Exact]`, `[S2 · Fuzzy]`, `[S3 · Unverified]`) is verified locally in your browser with exact character offsets. Click any pill to jump directly to the pulsing highlighted quote in the **Source Inspector**—hallucinated quotes are flagged immediately.
- **Multi-Workspace Library & Templates** — Manage multiple independent research canvases in IndexedDB (create blank canvases, rename, duplicate, switch between starter studies).
- **Full Node Reader, In-Place Re-Prompt & DAG Token Audit** — Double-click any card to read/edit full notes, regenerate with a refined prompt or different model, and audit exact **tokens saved vs. linear chat** (`-XX% ctx · N sibling branches excluded`).
- **Select-to-Branch from Source Text** — Highlight any passage in a loaded PDF, arXiv paper, or web article with your mouse and spawn a new branch anchored to that exact verbatim quote.
- **Interactive DAG Editing + Undo/Redo + `⌘K` Command Palette** — Drag handles between nodes to wire custom synthesis edges (with automatic cycle detection), undo/redo (`⌘Z` / `⌘⇧Z`), and jump smoothly across nodes, sources, and workspaces via `⌘K`.
- **In-Browser PDF + arXiv + Web Article Importer** — Drop local `.pdf` / `.md` / `.txt` files (parsed 100% client-side via lazy-loaded `pdfjs-dist`), fetch arXiv papers (`2408.03314`), or import public web articles via URL.
- **Zero-Backend, Local-First Privacy** — Try immediately with **zero API key** via the built-in bilingual (EN/CJK) BM25 engine, or connect directly from your browser to **local Ollama** (`http://localhost:11434/v1`), OpenAI, DeepSeek, or OpenRouter. Everything persists locally in **IndexedDB**.
- **One-Click Audited Markdown Export** — Export the entire canvas (or an isolated branch lineage) as a structured Markdown report with inline footnotes `[^1]` and a provenance verification audit table, plus portable `.branchlens.json` snapshots.

---

### Architecture Overview

```mermaid
flowchart LR
  subgraph Browser["100% Client-Side Browser App (Zero Backend)"]
    Import["PDF.js + arXiv + MD Importer"]
    UI["React Flow DAG Canvas\n(Branch · Critique · Fork ×2 · Synthesize)"]
    Store["Zustand Store + IndexedDB\n(Portable .branchlens.json)"]
    DAG["DAG Engine\n(Ancestry Isolation + Auto-Layout)"]
    Ret["BM25 Retriever\n(EN + CJK Passages)"]
    Verify["3-Tier Citation Verifier\n(Exact -> Offset Map -> Jaccard)"]
    Insp["Source Inspector\n(Exact <mark> Highlight & Scroll)"]
  end

  Import --> Store
  UI --> Store
  Store --> DAG
  Store --> Ret
  DAG --> LLM["Dual Streaming Client\n(Local BM25 Demo OR Ollama / BYOK SSE)"]
  Ret --> LLM
  LLM --> Verify
  Verify --> UI
  UI -- "Click Citation Pill" --> Insp
```

See [docs/RFC-001-architecture.md](./docs/RFC-001-architecture.md) for the complete engineering design rationale.

---

### Quick Start

```bash
git clone https://github.com/0718lol/branchlens.git
cd branchlens
npm install
npm run dev
```

Open `http://localhost:5173` (or try the [live GitHub Pages demo](https://0718lol.github.io/branchlens/)). An interactive demo workspace loads immediately—click any `[S1 · Exact]` badge, hit **Fork ×2**, or drop your own `.pdf` paper right away.

#### Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | Open Command Palette (jump to any node, source, workspace, or command) |
| `⌘Z` / `⌘⇧Z` | Undo / Redo canvas changes |
| `N` | New Root Research Inquiry |
| `T` | Tidy DAG Auto-Layout |
| `E` | Open Markdown Report & JSON Export |
| `Esc` | Clear multi-node selection |

#### Connecting Local Ollama (100% Private)

1. Start Ollama with CORS enabled for browser requests:
   ```bash
   OLLAMA_ORIGINS=* ollama serve
   ```
2. Open **Settings** (top right) → select **Ollama / BYOK OpenAI-Compatible** → click the **Local Ollama** preset (`http://localhost:11434/v1`) → save.

---

### Engineering & Verification

```bash
npm run typecheck   # Strict TypeScript project references check
npm test            # 29 Vitest unit tests (Auto-Research, Compare, Citations, BM25, DAG, Tokens, Importers, Export, SSE)
npm run build       # Code-split production bundle ready for GitHub Pages / Vercel
```

---

### License

MIT © 2026 BranchLens Contributors

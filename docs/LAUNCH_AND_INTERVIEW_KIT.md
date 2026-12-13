# BranchLens — Launch & Career Positioning Kit

This guide packages **BranchLens** for both **open-source traction** (GitHub Stars, Show HN, Reddit, X, 掘金) and **technical interviews** (AI Fullstack / Frontend Architecture / AI Product Engineer).

---

## 1. 60-Second Viral Demo Video Storyboard (X / YouTube / B站)

Record at 1440×900 or 1920×1080 (dark mode looks sharpest on social feeds):

- **0:00–0:08 (Hook):** Show a messy linear chat scrollbar → hard cut to BranchLens's clean 3-branch DAG canvas. Caption: *"Linear chat breaks down the moment you compare 4 papers."*
- **0:08–0:20 (Aha Moment #1 — Exact Provenance):** Click `[S1 · Exact]` on Branch A → watch the right-hand Source Inspector jump and flash-highlight the exact verbatim quote (`Char offsets [337..495]`).
- **0:20–0:35 (Aha Moment #2 — Isolated Branch + Critique):** Click **Critique** on Branch B → pick *"Stress-Test Failure Modes"* → watch live streaming tokens appear in a new child card without polluting sibling branches.
- **0:35–0:48 (Aha Moment #3 — Multi-Parent Synthesis):** Check two branch cards → click **Synthesize Selected** at bottom center → a green convergence node appears merging both branches with verified citations.
- **0:48–0:56 (Aha Moment #4 — Zero-Backend Export):** Click **Export Report** → preview the citation-audited Markdown report with footnotes + click **Settings** to show Local Ollama / BYOK toggle.
- **0:56–1:00 (CTA):** Show GitHub repo URL + *"100% Local-First · MIT Licensed · Try live with zero API key"*.

---

## 2. Launch Post Templates

### A. Show HN / Reddit (`r/LocalLLaMA`, `r/MachineLearning`, `r/webdev`)

> **Title:** Show HN: BranchLens – Local-first multi-branch AI research canvas with deterministic citation provenance
>
> Linear chat threads are terrible for deep research: the moment you explore a side hypothesis or compare 4 papers, abandoned turns pollute the context window ("sibling context pollution"), and you still have to `Cmd+F` every `[1]` citation to check if the LLM hallucinated it.
>
> I built **BranchLens**, an open-source, zero-backend research canvas:
> - **Branchable DAG Canvas:** Fork any node into parallel explorations or critiques. Each branch only sends its isolated ancestor lineage—never sibling branches. Select 2+ branches to create a multi-parent Synthesis node.
> - **Deterministic 3-Tier Citation Verifier:** Runs locally in the browser (exact substring → normalized character index-map → token Jaccard fallback). Clicking any citation pill jumps directly to the highlighted verbatim quote in the Source Inspector and flags unverified quotes visually.
> - **Zero-Setup Instant Try + Local Ollama / BYOK:** Ships with a client-side BM25 engine so you can test branching & highlighting immediately with no API key, or point it directly at local Ollama (`http://localhost:11434/v1`) or any OpenAI-compatible API. Everything stays in IndexedDB.
> - **One-Click Audited Markdown Export:** Converts the canvas (or a single branch) into a Markdown report with inline footnotes and a provenance verification table.
>
> Repo: `https://github.com/0718lol/branchlens` | Live Demo (GitHub Pages): `https://0718lol.github.io/branchlens/`
> Would love feedback on the DAG context isolation model and what source importers (PDF/arXiv) would be most useful next!

### B. 掘金 / V2EX / 即刻 / 小红书技术向

> **标题：** 受够了线性聊天框做深度研究，我开源了一个本地优先的「多分支 AI 研究画布」BranchLens（支持 Ollama + 原文逐字高亮溯源）
>
> 平时对比 4-5 篇论文或技术方案时，传统线性 Chat 框有三个致命痛点：
> 1. **上下文污染**：中间岔开问了一句废话，后面全被带偏；
> 2. **引用真假难辨**：AI 标了个 `[1]`，点不开也不知道是不是胡编的；
> 3. **隐私顾虑**：公司内部文档和未发表论文不敢直接上传云端平台。
>
> 所以我做并开源了 **BranchLens**（纯前端零后端，开箱即用）：
> - **DAG 多分支画布**：任意节点一键分叉（Branch / Critique），只继承当前祖先链路，彻底隔离兄弟分支干扰；勾选多个分支可一键 **Synthesize 合并收敛**。
> - **确定性三层引用核验引擎**：纯本地校验 AI 引用的原文片段（精确匹配 → 归一化偏移映射 → 句级 Jaccard 匹配），点击节点上的引用胶囊直接定位并高亮原文段落，幻觉引用直接标红预警。
> - **零 API Key 即可体验 + 支持本地 Ollama / BYOK**：内置浏览器端中英文 BM25 检索合成引擎，打开就能试；也能直连本地 Ollama 或 OpenAI/DeepSeek/OpenRouter，数据全存本地 IndexedDB。
> - **一键导出带审计表的 Markdown 研究报告**。
>
> 开源地址（求 Star ✨）：`https://github.com/0718lol/branchlens`
> 在线零门槛体验（免 API Key）：`https://0718lol.github.io/branchlens/`

---

## 3. Resume Bullet Points (STAR Format — Ready to Copy)

- **BranchLens — Local-First Multi-Branch AI Deep Research Canvas** *(Creator & Maintainer | TypeScript, React 19, React Flow, Zustand, Vite, Vitest)*
  - **Architected** a zero-backend, local-first AI research workbench modeling inquiries as a Directed Acyclic Graph (DAG) with strict topological ancestor context isolation and multi-parent branch synthesis, eliminating sibling context pollution during multi-document analysis.
  - **Engineered** a deterministic 3-tier client-side citation provenance verifier (exact substring, whitespace/case-normalized character offset index-mapping, and bilingual EN/CJK sentence Jaccard scoring), enabling click-to-highlight verbatim quote verification and automated hallucination flagging with zero LLM-as-a-judge latency.
  - **Implemented** a dual-mode streaming runtime combining an offline client-side BM25 lexical passage retriever (zero-friction instant demo) with an abortable OpenAI-compatible/Ollama SSE stream parser, IndexedDB persistence, and automated CI/CD deployment via GitHub Actions (18/18 unit tests passing across core engines).

---

## 4. Technical Interview Deep-Dive Q&A (Likely Follow-Ups)

1. **Q: Why build a deterministic client-side citation verifier instead of using LLM-as-a-Judge?**
   - *A:* LLM-as-a-judge doubles latency/cost per turn and is still stochastic. Deterministic 3-tier verification runs in <2ms in the browser, gives exact `[start, end]` offsets for DOM `<mark>` highlighting, and catches subtle paraphrasing or fabricated quotes with 100% reproducibility.
2. **Q: How does your Tier-2 normalized matcher map offsets back to the original un-normalized text?**
   - *A:* `normalizeWithMap()` builds a parallel `indexMap: number[]` while collapsing whitespace and normalizing curly quotes/dashes. When `normalized.indexOf(normQuote)` matches at `[normIdx, lastNormIdx]`, we recover `[indexMap[normIdx], indexMap[lastNormIdx] + 1]` in $O(1)$—guaranteeing the highlighted slice in the original source text never shifts even when newlines or multiple spaces differ.
3. **Q: Why did you isolate DAG ancestor lineages instead of passing the whole canvas to the LLM?**
   - *A:* Passing the full canvas causes both KV-cache cost blowup and "sibling context pollution" (abandoned or opposing hypotheses bias the current branch). `getAncestryLineage()` traverses only parent edges in topological order; users explicitly opt in to cross-branch merging via multi-parent Synthesis nodes.
4. **Q: How do you handle streaming when the LLM outputs a trailing JSON citations block?**
   - *A:* During live SSE streaming, we regex-strip any trailing incomplete ` ```citations... ` fence before pushing visible text to Zustand so users never see raw JSON flickering in the card; once `[DONE]` arrives, `parseStructuredResponse()` parses the JSON safely and runs `verifyCitations()` before committing the final verified badges.
5. **Q: What happens if a browser blocks IndexedDB or lacks newer HTML `<dialog>` APIs?**
   - *A:* `storage.ts` transparently falls back from IndexedDB to `localStorage`. For native `<dialog>`, `ModalDialog.tsx` uses `showModal()` + `closedby="any"` with a feature-detected pointer-outside fallback (`'closedBy' in HTMLDialogElement.prototype`) so Safari users still get light-dismiss without breaking text-selection drags.

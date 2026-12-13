# BranchLens

**本地优先的多分支 AI 深度研究画布，内置确定性原文逐字高亮溯源与 PDF/arXiv 直导引擎。**

[![CI](https://github.com/0718lol/branchlens/actions/workflows/ci.yml/badge.svg)](https://github.com/0718lol/branchlens/actions/workflows/ci.yml)
[![在线体验](https://img.shields.io/badge/在线体验-GitHub%20Pages-4f46e5)](https://0718lol.github.io/branchlens/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)

[在线零门槛体验（免 API Key）](https://0718lol.github.io/branchlens/?theme=dark) · [English](./README.md) · [架构设计文档 RFC](./docs/RFC-001-architecture.md) · [开源发布与面试包装包](./docs/LAUNCH_AND_INTERVIEW_KIT.md)

<p align="center">
  <a href="https://0718lol.github.io/branchlens/?theme=dark">
    <img src="./docs/assets/branchlens-hero.png" alt="BranchLens 本地优先多分支 AI 深度研究画布" width="100%" />
  </a>
</p>

---

### 为什么需要 BranchLens？

传统的线性聊天框并不适合严肃的深度研究（同时对比 4–5 篇论文/技术方案、分叉追问、逐句核验引用来源）：

- **⚡ Auto-Research 多智能体自动长树**：输入一个研究目标，画布自动执行 **Planner 任务拆解 → 3 路并行 Worker 流式探索/质疑 → Synthesizer 自动收敛终稿**，实时生长出带原文溯源的完整研究树。
- **⚖️ 双分支并排对比 & 证据重叠矩阵**：勾选画布上任意 2 个分支一键开启 **Compare Side-by-Side**，直观对比观点差异、Token 节省率、引用核验率以及 **共同共识来源 vs. 独有盲区证据矩阵**。
- **DAG 上下文隔离，告别兄弟分支污染**：从画布上任意节点一键分叉（**Branch 探索** / **Critique 质疑反推**），子节点仅继承其祖先链路，彻底隔离无效分支干扰。
- **双分支并行对比（`Fork ×2`）**：从同一节点同时流式生成「正面深挖 + 反向质疑」两条分支，或在 BYOK/Ollama 模式下同时对比两个不同模型的输出。
- **多分支收敛合成（Multi-Parent Synthesis）**：勾选画布上任意 2 个及以上节点，点击 **Synthesize Selected** 生成跨分支收敛结论节点。
- **确定性三层原文溯源校验**：所有 AI 结论附带本地校验的引用胶囊（`Exact` / `Fuzzy` / `Unverified`），点击即可在右侧 **Source Provenance 面板**自动滚动并高亮原文精确字符区间，幻觉引用直观标红预警。
- **多工作区管理 & 模板库**：本地 `IndexedDB` 独立存储多个研究画布，支持新建空白画布、重命名、复制、一键切换不同研究课题。
- **节点全屏阅读器、原地重跑与 Token 节省审计**：双击任意节点展开完整阅读/手动编辑笔记、修改 Prompt 或切换模型原地重生成，并实时量化展示 **相比线性聊天节省的 Token 百分比与被隔离的兄弟分支数**。
- **原文划词直接分叉（Select-to-Branch）**：在右侧源码面板中用鼠标划选任意句子，即可直接生成锚定该逐字片段的新分叉或质疑节点。
- **交互式连线 + 撤销重做 + `⌘K` 命令面板**：支持拖拽节点端口建立自定义多父节点连线（内置 DAG 环检测保护）、`⌘Z` / `⌘⇧Z` 撤销重做、`⌘K` 全局搜索并平滑聚焦定位到画布任意节点。
- **纯前端 PDF + arXiv + 网页文章直导**：本地 `.pdf` / `.md` / `.txt` 浏览器内解析（按需加载 `pdfjs-dist`），支持输入 arXiv ID 或任意公开文章 URL 一键抓取正文。
- **零后端、本地优先、开箱即用**：
  - **免 API Key 即可体验**：内置浏览器端中英文 BM25 检索与流式合成引擎；
  - **支持本地 Ollama 与 BYOK**：一键切换直连本地 Ollama（`http://localhost:11434/v1`）或 OpenAI / DeepSeek / OpenRouter，密钥仅保存在浏览器 `localStorage`，画布自动持久化于 `IndexedDB`。
- **一键导出带溯源审计表的 Markdown 报告**：支持导出整张画布或单条分支路径，自动生成结构化标题、脚注 `[^1]` 与逐字引用核验表，并支持 `.branchlens.json` 完整快照导入/导出。

---

### 快速开始

```bash
git clone https://github.com/0718lol/branchlens.git
cd branchlens
npm install
npm run dev
```

访问 `http://localhost:5173`（或直接打开 [GitHub Pages 在线 Demo](https://0718lol.github.io/branchlens/)），首次打开即自动加载完整交互示例，无需后端或密钥。

#### 快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | 打开全局命令面板（秒跳任意节点、源码、工作区或操作） |
| `⌘Z` / `⌘⇧Z` | 撤销 / 重做画布操作 |
| `N` | 新建根研究问题（New Root Inquiry） |
| `T` | 一键整理 DAG 自动布局（Tidy Layout） |
| `E` | 打开 Markdown 报告与 JSON 快照导出 |
| `Esc` | 清除多选状态 |

#### 直连本地 Ollama（完全离线隐私）

1. 启动 Ollama 并允许浏览器跨域访问：
   ```bash
   OLLAMA_ORIGINS=* ollama serve
   ```
2. 点击右上角 **Settings** → 选择 **Ollama / BYOK OpenAI-Compatible** → 点击 **Local Ollama** 预设保存即可。

---

### 工程质量验证

```bash
npm run typecheck   # 严格 TypeScript 类型检查
npm test            # 29 个核心引擎单元测试（Auto-Research、双分支对比、引用核验、BM25、DAG、Token 审计、PDF/arXiv/网页导入、导出、SSE）
npm run build       # 构建分包生产版本（内置 GitHub Pages 自动部署工作流）
```

---

### 开源协议

MIT License

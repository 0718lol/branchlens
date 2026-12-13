# BranchLens

**本地优先的多分支 AI 深度研究画布，内置确定性原文逐字高亮溯源与 PDF/arXiv 直导引擎。**

[![CI](https://github.com/0718lol/branchlens/actions/workflows/ci.yml/badge.svg)](https://github.com/0718lol/branchlens/actions/workflows/ci.yml)
[![在线体验](https://img.shields.io/badge/在线体验-GitHub%20Pages-4f46e5)](https://0718lol.github.io/branchlens/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)

[在线零门槛体验（免 API Key）](https://0718lol.github.io/branchlens/) · [English](./README.md) · [架构设计文档 RFC](./docs/RFC-001-architecture.md) · [开源发布与面试包装包](./docs/LAUNCH_AND_INTERVIEW_KIT.md)

---

### 为什么需要 BranchLens？

传统的线性聊天框并不适合严肃的深度研究（同时对比 4–5 篇论文/技术方案、分叉追问、逐句核验引用来源）：

- **DAG 上下文隔离，告别兄弟分支污染**：从画布上任意节点一键分叉（**Branch 探索** / **Critique 质疑反推**），子节点仅继承其祖先链路，彻底隔离无效分支干扰。
- **双分支并行对比（`Fork ×2`）**：从同一节点同时流式生成「正面深挖 + 反向质疑」两条分支，或在 BYOK/Ollama 模式下同时对比两个不同模型的输出。
- **多分支收敛合成（Multi-Parent Synthesis）**：勾选画布上任意 2 个及以上节点，点击 **Synthesize Selected** 生成跨分支收敛结论节点。
- **确定性三层原文溯源校验**：所有 AI 结论附带本地校验的引用胶囊（`Exact` / `Fuzzy` / `Unverified`），点击即可在右侧 **Source Provenance 面板**自动滚动并高亮原文精确字符区间，幻觉引用直观标红预警。
- **纯前端 PDF 解析 + arXiv 论文一键抓取**：直接拖入本地 `.pdf` / `.md` / `.txt`（通过按需加载的 `pdfjs-dist` 在浏览器本地提取），或输入 arXiv ID/链接（如 `2408.03314`）一键载入摘要与元数据。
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
npm test            # 21 个核心引擎单元测试（引用核验、BM25、DAG、PDF/arXiv 导入、导出、SSE）
npm run build       # 构建分包生产版本（内置 GitHub Pages 自动部署工作流）
```

---

### 开源协议

MIT License

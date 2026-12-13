import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';
import { exportWorkspaceToMarkdown } from './markdownExport.ts';

describe('Structured Markdown Report Exporter', () => {
  it('exports full workspace with grounding stats, provenance audit table, and footnotes', () => {
    const ws = createDemoWorkspace();
    const md = exportWorkspaceToMarkdown(ws);

    expect(md).toContain(`# ${ws.name}`);
    expect(md).toContain('Grounding Verification: **100%**');
    expect(md).toContain('## Citation Provenance Audit');
    expect(md).toContain('[^1]:');
    expect(md).toContain('## Source Corpus');
  });

  it('exports isolated branch lineage when focusNodeId is provided', () => {
    const ws = createDemoWorkspace();
    const md = exportWorkspaceToMarkdown(ws, { focusNodeId: 'node-branch-kv' });

    expect(md).toContain('Branch A: Long-Context Latency & Context Rot');
    expect(md).toContain('Architecture Tradeoff: Long-Context vs. RAG vs. Branched Memory');
    expect(md).not.toContain('Branch B: Hybrid BM25 + Deterministic Verification');
  });
});

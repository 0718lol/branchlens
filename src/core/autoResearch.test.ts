import { describe, expect, it } from 'vitest';
import { createDemoWorkspace } from '../data/demoWorkspace.ts';
import { buildDeterministicPlan, parsePlannerJson } from './autoResearch.ts';

describe('Auto-Research Planner Engine', () => {
  it('parses fenced LLM JSON planner outputs safely', () => {
    const raw = `Here is the plan:\n\`\`\`json\n[
      {"title": "Latency Profile", "prompt": "Measure TTFT scaling", "kind": "branch"},
      {"title": "Failure Modes", "prompt": "Challenge context rot", "kind": "critique"},
      {"title": "Local Privacy", "prompt": "Audit IndexedDB exposure", "kind": "branch"}
    ]\n\`\`\``;
    const parsed = parsePlannerJson(raw);
    expect(parsed).toHaveLength(3);
    expect(parsed?.[1].kind).toBe('critique');
    expect(parsed?.[0].title).toBe('Latency Profile');
  });

  it('returns null gracefully on malformed planner output', () => {
    expect(parsePlannerJson('not json at all')).toBeNull();
    expect(parsePlannerJson('[{"title":"only one","prompt":"x"}]')).toBeNull();
  });

  it('builds a 3-branch source-aware research plan deterministically', () => {
    const ws = createDemoWorkspace();
    const plan = buildDeterministicPlan(
      'How should we combine hybrid RAG and local-first privacy?',
      ws.sources,
    );
    expect(plan.branches).toHaveLength(3);
    expect(plan.branches.some((b) => b.kind === 'critique')).toBe(true);
    expect(plan.synthesisPrompt).toContain('hybrid RAG');
  });
});

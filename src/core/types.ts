export type CitationStatus = 'exact' | 'fuzzy' | 'unverified';

export interface SourceDocument {
  id: string;
  shortCode: string; // e.g., "S1", "S2"
  title: string;
  author: string;
  url?: string;
  tags: string[];
  content: string;
  addedAt: string;
}

export interface RawCitationInput {
  sourceId: string;
  quote: string;
  claim: string;
}

export interface Citation {
  id: string;
  label: string; // e.g., "S1"
  sourceId: string;
  quote: string;
  claim: string;
  status: CitationStatus;
  /** Inclusive start offset in SourceDocument.content (-1 if unverified) */
  startOffset: number;
  /** Exclusive end offset in SourceDocument.content (-1 if unverified) */
  endOffset: number;
  /** 0..1 grounding confidence score */
  score: number;
}

export type NodeKind = 'root' | 'branch' | 'critique' | 'synthesis';

export interface ResearchNode {
  id: string;
  kind: NodeKind;
  title: string;
  prompt: string;
  answer: string;
  parentIds: string[];
  citations: Citation[];
  model: string;
  status: 'idle' | 'streaming' | 'error';
  errorMessage?: string;
  createdAt: string;
  position: { x: number; y: number };
}

export type LLMMode = 'demo' | 'openai-compatible';

export interface LLMSettings {
  mode: LLMMode;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  sources: SourceDocument[];
  nodes: ResearchNode[];
  updatedAt: string;
}

export interface ActiveCitationHighlight {
  sourceId: string;
  citationId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  status: CitationStatus;
  fromNodeId: string;
}

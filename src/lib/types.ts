export type AgentMode = "strict" | "hybrid";

export type AppTab = "chat" | "analyst" | "flowchart" | "graph";

export type DocType = "pdf" | "txt" | "md" | "csv" | "json" | "url";

export interface DocChunk {
  id: string;
  docId: string;
  filename: string;
  index: number;
  page: number;
  text: string;
  tokens: string[];
}

export interface ScoredChunk extends DocChunk {
  score: number;
  bm25Score: number;
  overlapScore: number;
}

export interface UploadedDoc {
  id: string;
  name: string;
  type: DocType;
  size: number;
  content: string;
  chunks: DocChunk[];
  active: boolean;
  uploadedAt: string;
  rows?: Record<string, string | number>[];
  columns?: string[];
}

export interface PipelineStep {
  id: string;
  label: string;
  detail: string;
  status: "pending" | "running" | "done" | "warn" | "error";
  durationMs?: number;
  meta?: string;
}

export interface CritiqueRound {
  round: number;
  verdict: "ACCEPTABLE" | "NEEDS_REVISION" | "PASS";
  groundingScore: number;
  citationCount: number;
  issues: string[];
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  mode?: AgentMode;
  engine?: "groq" | "gemini" | "local";
  steps?: PipelineStep[];
  citations?: ScoredChunk[];
  critiques?: CritiqueRound[];
  confidence?: number;
  latencyMs?: number;
  mermaidCode?: string;
}

export interface GraphNode {
  id: string;
  label: string;
  group: "document" | "entity" | "concept";
  weight: number;
  docId?: string;
  snippet?: string;
}

export interface GraphLink {
  source: string;
  target: string;
  weight: number;
}

export interface ApiSettings {
  provider: "auto" | "groq" | "gemini" | "local";
  groqKey: string;
  geminiKey: string;
  critiqueLoops: number;
  topK: number;
}

export interface ChartSpec {
  id: string;
  title: string;
  type: "bar" | "line" | "pie" | "area";
  xKey: string;
  yKey: string;
  data: Record<string, string | number>[];
}

export interface AnalysisSummary {
  headline: string;
  narrative: string;
  metrics: { label: string; value: string; delta?: string }[];
  charts: ChartSpec[];
  table: Record<string, string | number>[];
  columns: string[];
}

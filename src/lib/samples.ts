import { UploadedDoc } from "./types";
import { chunkDocument, parseCsvText } from "./ragEngine";

export const SAMPLE_DOC_ARCH = `# Cognos Agentic RAG Architecture Specification

## 1. System Overview
Cognos is an enterprise-grade Agentic Retrieval-Augmented Generation (RAG) platform designed for verifiable Document Q&A, automated data analysis, and process visualization. Unlike single-pass chatbots, Cognos routes every user query through a multi-stage verification pipeline combining hybrid search, strict grounding gates, and iterative self-critique loops.

## 2. Hybrid Retrieval Pipeline
The retrieval engine combines two complementary signals:
- **Lexical Retrieval (BM25)**: Excels at exact terminology, acronyms, product codes, and numeric identifiers.
- **Dense Semantic Matching**: Captures conceptual similarity and paraphrased intent across document passages.
- **Reciprocal Rank Fusion (RRF)**: Merges BM25 and semantic rankings using a smoothing constant k=60 to eliminate single-signal bias.
- **Context Isolation**: Only documents toggled as Active in the Knowledge Base are searched, guaranteeing zero cross-document leakage.

## 3. Operating Modes
- **Strict Vault Mode**: Restricts generation strictly to facts explicitly present in the active document chunks. Every factual claim must carry a source citation. If evidence is insufficient, the agent refuses politely rather than hallucinating.
- **Hybrid Research Mode**: Prioritizes internal documents first, identifies knowledge gaps, and synthesizes complementary web-scale knowledge while transparently marking internal vs external sources.

## 4. Self-Critique Loop
When Quality Loops are set above 0, a dedicated Critic stage inspects every generated answer:
1. Extracts factual statements from the draft answer.
2. Computes lexical and semantic grounding against the retrieved chunks.
3. Counts explicit inline citations ([Source: filename, p.X]).
4. Flags unsupported claims or missing details and triggers a targeted refinement pass until the verdict reaches ACCEPTABLE.

## 5. Deployment & Security
- Zero-persistence stateless serverless API routes deploy cleanly on Vercel.
- Client-side document indexing protects user files inside the browser sandbox.
- Optional Bring-Your-Own-Key support enables live Groq Llama 3.3 70B and Google Gemini 2.0 Flash inference.`;

export const SAMPLE_DOC_POLICY = `# Enterprise AI Governance & Release Policy (2026)

## Scope & Approval Flow
All production AI features must pass four sequential gates before customer rollout:
1. **Data Intake Review**: Verify uploaded documents contain no unredacted PII or restricted credentials.
2. **Grounding Benchmark**: Achieve at least 90% citation accuracy across 50 golden evaluation queries in Strict Vault mode.
3. **Latency & Cost Gate**: Maintain median time-to-first-token below 1.8 seconds and keep token cost under $0.004 per session.
4. **Red-Team Audit**: Execute prompt injection tests using untrusted XML wrappers to confirm instructions outside <user_query> tags are ignored.

## Incident Escalation
- Severity 1 (Hallucination in Strict Mode): Freeze deployment immediately and notify the ML Platform Lead within 15 minutes.
- Severity 2 (Latency > 4s): Activate fallback speedy model tier (Llama 3.1 8B Instant) and scale retry backoff.
- Severity 3 (Formatting drift): Log trace ID and patch prompt template in the next sprint cycle.

## Quarterly Review Cadence
The AI Governance Committee reviews citation coverage, user feedback scores, and dataset drift on the first Tuesday of every quarter.`;

export const SAMPLE_SALES_CSV = `month,product,region,revenue,orders,refunds,conversion_rate
2026-01,Mr. Fuzzy Bear,North America,48200,964,18,4.2
2026-01,Forever Love Bear,Europe,29400,490,9,3.8
2026-01,Birthday Sugar Panda,Asia Pacific,21800,474,11,3.5
2026-01,Hudson River Mini Bear,North America,16500,550,6,4.9
2026-02,Mr. Fuzzy Bear,North America,52100,1042,15,4.5
2026-02,Forever Love Bear,Europe,36800,613,12,4.4
2026-02,Birthday Sugar Panda,Asia Pacific,24900,541,10,3.9
2026-02,Hudson River Mini Bear,North America,18900,630,7,5.1
2026-03,Mr. Fuzzy Bear,North America,57400,1148,14,4.8
2026-03,Forever Love Bear,Europe,33200,553,8,4.1
2026-03,Birthday Sugar Panda,Asia Pacific,28700,624,13,4.2
2026-03,Hudson River Mini Bear,North America,22400,747,5,5.4
2026-04,Mr. Fuzzy Bear,North America,61900,1238,16,5.0
2026-04,Forever Love Bear,Europe,38900,648,10,4.6
2026-04,Birthday Sugar Panda,Asia Pacific,31500,685,12,4.5
2026-04,Hudson River Mini Bear,North America,25600,853,6,5.6
2026-05,Mr. Fuzzy Bear,North America,64800,1296,19,5.1
2026-05,Forever Love Bear,Europe,41500,692,11,4.7
2026-05,Birthday Sugar Panda,Asia Pacific,34200,743,9,4.8
2026-05,Hudson River Mini Bear,North America,27900,930,8,5.8`;

export function createSampleDocuments(): UploadedDoc[] {
  const now = new Date().toISOString();

  const archDoc: UploadedDoc = {
    id: "sample-arch",
    name: "Cognos_Architecture_Spec.md",
    type: "md",
    size: SAMPLE_DOC_ARCH.length,
    content: SAMPLE_DOC_ARCH,
    chunks: chunkDocument("sample-arch", "Cognos_Architecture_Spec.md", SAMPLE_DOC_ARCH),
    active: true,
    uploadedAt: now,
  };

  const policyDoc: UploadedDoc = {
    id: "sample-policy",
    name: "AI_Governance_Policy_2026.md",
    type: "md",
    size: SAMPLE_DOC_POLICY.length,
    content: SAMPLE_DOC_POLICY,
    chunks: chunkDocument("sample-policy", "AI_Governance_Policy_2026.md", SAMPLE_DOC_POLICY),
    active: true,
    uploadedAt: now,
  };

  const parsedCsv = parseCsvText(SAMPLE_SALES_CSV);
  const csvDoc: UploadedDoc = {
    id: "sample-sales",
    name: "ecommerce_sales_2026.csv",
    type: "csv",
    size: SAMPLE_SALES_CSV.length,
    content: SAMPLE_SALES_CSV,
    chunks: chunkDocument(
      "sample-sales",
      "ecommerce_sales_2026.csv",
      `Dataset ecommerce_sales_2026.csv with columns: ${parsedCsv.columns.join(", ")} and ${parsedCsv.rows.length} rows.\n` +
        SAMPLE_SALES_CSV
    ),
    active: true,
    uploadedAt: now,
    rows: parsedCsv.rows,
    columns: parsedCsv.columns,
  };

  return [archDoc, policyDoc, csvDoc];
}

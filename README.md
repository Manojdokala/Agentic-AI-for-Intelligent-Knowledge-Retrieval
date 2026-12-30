<div align="center">

# 🤖 Cognos — Agentic AI for Intelligent Knowledge Retrieval

**An animated, multi-agent RAG & Data Intelligence Studio for verifiable Document Q&A, iterative self-critique, interactive CSV analytics, process mapping, and knowledge graph exploration.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-00C7B7?style=for-the-badge&logo=vercel&logoColor=white)](https://cognos-intelligent-knowledge-retriv.vercel.app/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/Manojdokala/Agentic-AI-for-Intelligent-Knowledge-Retrieval)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.1.12-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-Animated-FF0055?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)

<br />

### 🌐 Live App: [cognos-intelligent-knowledge-retriv.vercel.app](https://cognos-intelligent-knowledge-retriv.vercel.app/)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FManojdokala%2FAgentic-AI-for-Intelligent-Knowledge-Retrieval)

</div>

---

## 📌 Table of Contents

- [Why Cognos?](#-why-cognos)
- [System Architecture](#️-system-architecture)
- [Agent Execution Sequence](#-agent-execution-sequence)
- [Core Modules & Deep Dive](#-core-modules--deep-dive)
- [Try These Queries Live](#-try-these-queries-live)
- [API Reference](#-api-reference)
- [Environment Variables](#-environment-variables)
- [Tech Stack](#️-tech-stack)
- [Local Development](#-local-development)
- [Project Structure](#-project-structure)
- [Legacy Python Backend (`backend/`)](#-legacy-python-backend-backend)
- [Roadmap](#-roadmap)
- [Author](#-author)

---

## 💡 Why Cognos?

Traditional RAG demos pass a query to a vector lookup and return a black-box LLM response — making it hard to verify sources, prevent hallucinations, or analyze structured CSV data. **Cognos** solves this with a transparent, multi-stage agentic workflow:

| Standard RAG Chatbot | Cognos Agentic RAG Studio |
|---|---|
| Black-box answer with no visibility | Live animated **Agent Pipeline Trace** with per-stage timing |
| Mixes uploaded docs & guesses silently | Explicit **Strict Vault** (refuses unsupported queries) vs **Hybrid Research** mode |
| Single-pass generation | Configurable **Self-Critique Loops** (`0–3`) checking grounding & citations |
| All uploaded files always queried | Per-file **Active / Muted** toggles for strict context isolation |
| Text-only chat | Integrated **Data Analyst (Recharts)**, **Process Mapper (Mermaid.js)** & **Knowledge Graph** |
| Fails without paid API keys | Works **out of the box** in Local Grounded Engine mode; upgrades automatically to Groq / Gemini |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    U["User Query / Upload / URL"] --> R["Input Router"]
    R -->|"Strict Vault"| B["BM25 + Overlap Retriever"]
    R -->|"Hybrid Research"| H["Active Docs + Reasoning"]
    B --> G["Context Isolation Gate"]
    H --> G
    G --> S["Synthesizer Engine<br/>(Local / Groq / Gemini)"]
    S --> C{"Self-Critique Loop<br/>(0–3 Rounds)"}
    C -->|"Issues Detected"| S
    C -->|"Verified / Acceptable"| O["Streamed Answer<br/>+ Inline Citations + Trace"]

    U -->|"CSV Upload"| D["Data Analyst Lab<br/>(PapaParse + Recharts)"]
    U -->|"Docs / Steps"| P["Process Mapper Studio<br/>(Mermaid.js)"]
    U -->|"Active Corpus"| K["Knowledge Graph Explorer<br/>(Interactive SVG)"]
```

---

## 🔄 Agent Execution Sequence

```mermaid
sequenceDiagram
    actor User
    participant UI as Cognos Studio UI
    participant RAG as Hybrid BM25 Engine
    participant API as Serverless /api/chat
    participant Critic as Self-Critique Verifier

    User->>UI: Submit query + select Strict/Hybrid mode
    UI->>RAG: Filter active docs & score chunks (BM25 + phrase bonus)
    RAG-->>UI: Top-K normalized chunks with page metadata
    alt API Key Available (Groq / Gemini)
        UI->>API: POST query + context wrapped in <user_query>
        API-->>UI: Grounded LLM response with [Source: file, p.X]
    else Zero-Key Local Mode
        UI->>RAG: Extractive grounded synthesis + citations
    end
    UI->>Critic: Verify citation count & lexical grounding (0–3 rounds)
    Critic-->>UI: Verdict (PASS / NEEDS_REVISION / ACCEPTABLE)
    UI-->>User: Stream tokens + expandable Pipeline Trace + Mermaid chart
```

---

## 🚀 Core Modules & Deep Dive

### 1. Animated Agent Chat (`Strict Vault` & `Hybrid Research`)
- **Dual Operating Modes** with spring-animated Framer Motion pill toggles:
  - **Strict Vault:** Answers strictly from active document chunks and attaches inline citations (`[Source: filename, p.X]`). Gracefully refuses out-of-scope questions instead of hallucinating.
  - **Hybrid Research:** Prioritizes internal documents first and transparently supplements missing gaps when an external LLM provider is configured.
- **Anti-Injection Guardrail:** User input is wrapped inside `<user_query>...</user_query>` XML tags in the serverless prompt so untrusted text cannot override system grounding instructions.
- **Pre-Loaded Demo Corpus:** Launches with three sample files (`Cognos_Architecture_Spec.md`, `AI_Governance_Policy_2026.md`, and `ecommerce_sales_2026.csv`) so visitors can test every tab immediately.

### 2. Hybrid Retrieval Engine (`src/lib/ragEngine.ts`)
- **Paragraph-Aware Chunking:** Splits documents into ~`680`-char chunks with `120`-char overlap and estimated page tracking.
- **BM25 + Term Overlap Scoring:** Uses Okapi BM25 (`k1 = 1.5`, `b = 0.75`) combined with query term overlap and exact phrase bonuses, normalized to a `0–100%` relevance score.
- **Context Isolation:** Only chunks belonging to documents toggled **Active** enter retrieval — muting a file instantly removes it from Q&A, flowcharts, and the knowledge graph.

### 3. Live Agent Pipeline Trace & Self-Critique (`src/components/PipelineTrace.tsx`)
- Displays a live animated 4-stage execution bar (`Input Router` → `Hybrid Retriever` → `Synthesizer` → `Self-Critique`).
- Every assistant message includes an expandable trace panel with:
  - Stage latency (`ms`) and grounding confidence percentage
  - Round-by-round critique verdicts (`PASS`, `NEEDS_REVISION`, `ACCEPTABLE`) with citation counts and flagged issues
  - Retrieved chunk cards with relevance progress bars and source page labels

### 4. Interactive Data Analyst Lab (`src/components/DataAnalystView.tsx`)
- Parses CSV files entirely client-side using **PapaParse** (privacy-first, zero server upload needed).
- Auto-detects numeric metrics, categorical groupings, and date/month columns.
- Dynamically renders animated **KPI cards**, **narrative insight summaries**, and four **Recharts** visualizations: **Bar**, **Pie (donut)**, **Area trend**, and **Line** charts, plus a sticky-header data preview table.

### 5. Process Mapper Studio (`src/components/MermaidDiagram.tsx`)
- Converts any active document or pasted workflow steps into clean **Mermaid.js** flowcharts (`graph TD`).
- Includes interactive zoom controls (`0.6x–1.8x`), **Preview / Code** toggle, and one-click clipboard copy.
- Also triggers automatically inside **Agent Chat** when a query asks for a *flowchart*, *process*, *workflow*, *pipeline*, or *diagram*.

### 6. Knowledge Graph Explorer (`src/components/KnowledgeGraph.tsx`)
- Dynamically builds a radial **SVG Entity & Concept Graph** from active documents.
- Distinguishes **Documents** (cyan), **Shared Concepts** spanning multiple files (violet), and **Entities** (emerald).
- Hover any node to illuminate its connected neighborhood; click to inspect its snippet, weight, and link count in the side inspector.

### 7. Dual-Engine Settings Modal (`src/components/SettingsModal.tsx`)
- Choose **Auto**, **Groq (`llama-3.3-70b-versatile`)**, **Google Gemini (`gemini-2.0-flash`)**, or **Local Grounded Engine**.
- Configure optional client-side API keys (never stored server-side), **Self-Critique Quality Loops (`0–3`)**, and **Top-K Chunks (`2–8`)**.

---

## 🧪 Try These Queries Live

Open the [Live App](https://cognos-intelligent-knowledge-retriv.vercel.app/) and try these prompts:

1. **Grounded Synthesis:** `Summarize the hybrid retrieval pipeline and RRF scoring`
2. **Policy Extraction:** `What are the 4 sequential release approval gates?`
3. **Inline Flowchart Generation:** `Draw a flowchart of the incident escalation workflow`
4. **Strict Vault Negative Test:** `Who won the 1998 World Cup?` *(should refuse cleanly in Strict mode!)*
5. **Data Analyst Tab:** `Show revenue by product and monthly trend` or `orders by region`

---

## 🔌 API Reference

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Returns online status, runtime (`vercel-serverless`), and whether `GROQ_API_KEY` / `GEMINI_API_KEY` are configured in server env. |
| `/api/chat` | `POST` | Runs grounded synthesis via **Groq Llama 3.3 70B** or **Gemini 2.0 Flash**; returns `{ engine: "local", fallback: true }` when no key is set. |
| `/api/scrape` | `POST` | Fetches a public `http://` or `https://` URL, strips scripts/nav/footer HTML, and returns clean extracted text for Knowledge Base ingestion. |

**Example `POST /api/chat` payload:**
```json
{
  "query": "Summarize the hybrid retrieval pipeline",
  "mode": "strict",
  "provider": "auto",
  "critiqueLoops": 2,
  "context": [
    {
      "filename": "Cognos_Architecture_Spec.md",
      "page": 1,
      "text": "The retrieval engine combines BM25 and dense semantic matching..."
    }
  ]
}
```

---

## 🔐 Environment Variables

Cognos works with **zero environment variables**. To enable live LLM inference server-side on Vercel or locally, add:

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Optional | Enables **Groq `llama-3.3-70b-versatile`** via `/api/chat`. |
| `GEMINI_API_KEY` | Optional | Enables **Google Gemini `gemini-2.0-flash`** via `/api/chat`. |

See [`.env.example`](.env.example) for a starter template.

---

## 🛠️ Tech Stack

- **Framework:** Next.js `15.1.12` (App Router, patched for CVE-2025-66478), React `19`, TypeScript `5`
- **Styling & Animation:** Tailwind CSS `v4`, Framer Motion `12`, Lucide Icons
- **Visualization:** Recharts `2`, Mermaid.js `11`, custom interactive SVG graph
- **Parsing & Markdown:** PapaParse, `react-markdown`, `remark-gfm`
- **Deployment:** Vercel Serverless Functions (`vercel.json`)
- **Legacy Python Stack (`backend/`):** FastAPI, Streamlit, ChromaDB, LangChain, Sentence-Transformers, `rank-bm25`, Groq & Google GenAI

---

## ⚡ Local Development

```bash
# 1. Clone the repository
git clone https://github.com/Manojdokala/Agentic-AI-for-Intelligent-Knowledge-Retrieval.git
cd Agentic-AI-for-Intelligent-Knowledge-Retrieval

# 2. Install dependencies
npm install

# 3. (Optional) Configure API keys
cp .env.example .env.local

# 4. Run development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). For a production build check:

```bash
npm run build
npm run start
```

---

## 📁 Project Structure

```text
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts      # Serverless Groq / Gemini / Local fallback endpoint
│   │   │   ├── health/route.ts    # Runtime & provider availability check
│   │   │   └── scrape/route.ts    # Public URL HTML-to-text extractor
│   │   ├── globals.css            # Obsidian theme, aurora animations & markdown styles
│   │   ├── layout.tsx             # Root metadata & dark shell
│   │   └── page.tsx               # App entry point
│   ├── components/
│   │   ├── CognosApp.tsx          # Main animated studio shell & chat composer
│   │   ├── DataAnalystView.tsx    # Recharts interactive analytics dashboard
│   │   ├── KnowledgeGraph.tsx     # Interactive SVG entity/concept graph
│   │   ├── MermaidDiagram.tsx     # Zoomable Mermaid.js flowchart renderer
│   │   ├── PipelineTrace.tsx      # Collapsible stage & self-critique trace panel
│   │   └── SettingsModal.tsx      # Provider, API key & loop controls modal
│   └── lib/
│       ├── dataAnalyst.ts         # CSV statistical profiler & chart spec builder
│       ├── ragEngine.ts           # Chunker, BM25 retriever, graph & critique engine
│       ├── samples.ts             # Built-in demo documents & sales dataset
│       └── types.ts               # Shared TypeScript interfaces
├── backend/                       # Legacy FastAPI + Streamlit + ChromaDB backend
│   ├── app/                       # Orchestrator, retriever, ingest, LLM client, agents
│   ├── prompts/                   # strict_system.txt, hybrid_system.txt, self_critique.txt
│   ├── integrity_check.py         # Syntax & module integrity check (PASSES)
│   ├── requirements.txt           # Complete Python dependency list
│   └── ui.py                      # Legacy Streamlit frontend
├── .env.example
├── .gitignore
├── vercel.json
└── package.json
```

---

## 🔧 Legacy Python Backend (`backend/`)

The original FastAPI + Streamlit + ChromaDB backend is preserved and bug-fixed under [`backend/`](./backend/):
- Implemented `VectorStore.reset()` so `/reset` clears ChromaDB cleanly instead of crashing.
- Added `retriever.refresh()` after `/upload` and `/reset` so BM25 stays synchronized.
- Fixed self-critique and refinement prompts in `orchestrator.py` to use `full_context`.
- Decoupled backend singletons from Streamlit's `@st.cache_resource`.
- Removed duplicate `analyze_file()` in `data_analyst.py` and duplicate `critique_loops` field in `api.py`.
- Added real USD cost estimation in `llm_client.py` and sanitized uploaded filenames.
- Added missing `prompts/self_critique.txt` and missing packages to `requirements.txt`.
- Verified with `python backend/integrity_check.py` (0 errors).

---

## 🗺️ Roadmap

- [ ] Client-side PDF binary text extraction via `pdfjs-dist`
- [ ] Token-by-token SSE streaming from Groq & Gemini inside `/api/chat`
- [ ] Persistent chat & document storage option (IndexedDB)
- [ ] Exportable chat report & Mermaid SVG download
- [ ] Multi-document CSV join support inside Data Analyst Lab

---

## 👤 Author

**Manoj Dokala**
- GitHub: [@Manojdokala](https://github.com/Manojdokala)
- Live App: [cognos-intelligent-knowledge-retriv.vercel.app](https://cognos-intelligent-knowledge-retriv.vercel.app/)

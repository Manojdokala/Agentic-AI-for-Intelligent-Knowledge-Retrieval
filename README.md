<div align="center">

# 🤖 Cognos — Agentic AI for Intelligent Knowledge Retrieval

**An animated, multi-agent RAG & Data Intelligence Studio built for verifiable Document Q&A, interactive analytics, process flowcharts, and knowledge graph exploration.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-00C7B7?style=for-the-badge&logo=vercel&logoColor=white)](https://cognos-intelligent-knowledge-retriv.vercel.app/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-Animated-FF0055?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)

<br />

### 🌐 Live App: [cognos-intelligent-knowledge-retriv.vercel.app](https://cognos-intelligent-knowledge-retriv.vercel.app/)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FManojdokala%2FAgentic-AI-for-Intelligent-Knowledge-Retrieval)

</div>

---

## ✨ Overview

**Cognos** transforms static documents, URLs, and CSV datasets into an interactive, verifiable knowledge workspace. Unlike basic single-pass RAG chatbots, every query flows through a transparent, animated **multi-stage agent pipeline** with strict grounding gates, citation tracking, and iterative self-critique loops.

It runs **out of the box with zero API keys** via the built-in Local Grounded BM25/TF-IDF RAG Engine, and seamlessly upgrades to **Groq (`llama-3.3-70b-versatile`)** or **Google Gemini (`gemini-2.0-flash`)** when API keys are added in Settings or Vercel Environment Variables.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    U["User Query / Upload"] --> R["Input Router"]
    R -->|"Strict Vault"| B["BM25 + Semantic Retriever"]
    R -->|"Hybrid Research"| H["Docs + External Reasoning"]
    B --> G["Context Isolation Gate"]
    H --> G
    G --> S["Synthesizer (Local / Groq / Gemini)"]
    S --> C{"Self-Critique Loop"}
    C -->|"Issues Found"| S
    C -->|"Verified"| O["Cited Answer + Pipeline Trace"]

    U -->|"CSV Data"| D["Data Analyst (Recharts)"]
    U -->|"Workflow Text"| P["Process Mapper (Mermaid.js)"]
    U -->|"Active Docs"| K["Knowledge Graph Explorer"]
```

---

## 🚀 Key Features

| Module | What It Does |
|---|---|
| **Animated Agent Chat** | Dual-mode studio (**Strict Vault** docs-only vs **Hybrid Research**) with sliding Framer Motion indicators, streaming replies, and quick demo prompts. |
| **Live Pipeline Trace** | Collapsible per-message execution trace showing every stage (`Router` → `Retriever` → `Synthesizer` → `Self-Critique`), latency, grounding score, and retrieved chunk cards. |
| **Knowledge Base Manager** | Drag-and-drop upload (`.md`, `.txt`, `.csv`, `.json`), public URL ingestion (`/api/scrape`), per-file **Active/Muted** isolation toggles, and pre-loaded sample files. |
| **Data Analyst Lab** | Natural-language profiling over CSV datasets with animated KPI cards, interactive **Recharts** bar/pie/area/line visualizations, and sticky preview tables. |
| **Process Mapper Studio** | Converts any active document or pasted workflow steps into interactive, zoomable **Mermaid.js** flowcharts with Preview/Code toggle and Copy. |
| **Knowledge Graph Explorer** | Interactive radial SVG graph linking active documents, shared concepts, and entities. Hover to highlight neighborhoods; click any node to inspect its snippet. |
| **Serverless API Ready** | Next.js App Router API routes (`/api/chat`, `/api/scrape`, `/api/health`) optimized for 1-click **Vercel** deployment. |

---

## 🛠️ Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Motion & UI:** Framer Motion, Lucide Icons, glassmorphic dark-mode design system
- **Data & Diagrams:** Recharts, PapaParse, Mermaid.js, React Markdown (`remark-gfm`)
- **AI Providers:** Built-in Local BM25 RAG Engine · Groq (`llama-3.3-70b-versatile`) · Google Gemini (`gemini-2.0-flash`)
- **Legacy Backend (`backend/`):** FastAPI, Streamlit, ChromaDB, LangChain, Sentence-Transformers (bug-fixed & preserved)

---

## ⚡ Quick Start (Local)

```bash
git clone https://github.com/Manojdokala/Agentic-AI-for-Intelligent-Knowledge-Retrieval.git
cd Agentic-AI-for-Intelligent-Knowledge-Retrieval
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ☁️ Deploy Live on Vercel

1. Click the **Deploy with Vercel** button above, or import this repo at [vercel.com/new](https://vercel.com/new).
2. Keep the default **Next.js** framework settings (`vercel.json` is pre-configured).
3. *(Optional)* Add Environment Variables in Vercel **Project Settings → Environment Variables**:
   - `GROQ_API_KEY` — enables live **Llama 3.3 70B** synthesis.
   - `GEMINI_API_KEY` — enables live **Gemini 2.0 Flash** synthesis.
4. Click **Deploy**.

---

## 📁 Repository Structure

```text
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts      # Serverless Groq / Gemini / Local fallback endpoint
│   │   │   ├── health/route.ts    # Runtime & provider availability check
│   │   │   └── scrape/route.ts    # Public URL text extractor
│   │   ├── globals.css            # Obsidian theme, aurora animations & prose styles
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── CognosApp.tsx          # Main animated studio shell
│   │   ├── DataAnalystView.tsx    # Recharts interactive analytics view
│   │   ├── KnowledgeGraph.tsx     # Interactive SVG entity/concept graph
│   │   ├── MermaidDiagram.tsx     # Zoomable Mermaid.js renderer
│   │   ├── PipelineTrace.tsx      # Collapsible stage & self-critique trace
│   │   └── SettingsModal.tsx      # Provider, API keys & quality loop sliders
│   └── lib/
│       ├── dataAnalyst.ts         # CSV profiler & chart spec generator
│       ├── ragEngine.ts           # Chunker, BM25 retriever, graph & critique engine
│       ├── samples.ts             # Built-in demo documents & dataset
│       └── types.ts
├── backend/                       # Legacy FastAPI + Streamlit + ChromaDB backend (bug-fixed)
├── .env.example
├── vercel.json
└── package.json
```

---

## 🔧 Legacy Python Backend (`backend/`)

The original FastAPI + Streamlit + ChromaDB backend is preserved and fixed under [`backend/`](./backend/):
- Implemented `VectorStore.reset()` so `/reset` works cleanly.
- Added `retriever.refresh()` calls after `/upload` and `/reset` so BM25 stays in sync.
- Fixed self-critique/refinement prompts in `orchestrator.py` to pass `full_context`.
- Decoupled backend singletons from `@st.cache_resource`.
- Removed duplicate `analyze_file()` in `data_analyst.py` and duplicate `critique_loops` field in `api.py`.
- Added cost estimation in `llm_client.py` and sanitized upload filenames.
- Added missing `prompts/self_critique.txt` and missing packages to `requirements.txt`.
- Verified with `python backend/integrity_check.py` (PASSED).

---

## 👤 Author

**Manoj Dokala** — [GitHub](https://github.com/Manojdokala) · [Live Demo](https://cognos-intelligent-knowledge-retriv.vercel.app/)

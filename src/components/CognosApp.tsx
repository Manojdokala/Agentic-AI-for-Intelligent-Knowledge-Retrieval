"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BarChart3,
  Bot,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Menu,
  MessageSquare,
  Network,
  PanelLeftClose,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  Zap,
} from "lucide-react";
import {
  AgentMode,
  ApiSettings,
  AppTab,
  ChatMessage,
  PipelineStep,
  UploadedDoc,
} from "@/lib/types";
import { createSampleDocuments } from "@/lib/samples";
import {
  chunkDocument,
  generateFlowchartFromText,
  parseCsvText,
  retrieveHybridChunks,
  runSelfCritique,
  synthesizeLocalAnswer,
} from "@/lib/ragEngine";
import PipelineTrace from "./PipelineTrace";
import MermaidDiagram from "./MermaidDiagram";
import DataAnalystView from "./DataAnalystView";
import KnowledgeGraph from "./KnowledgeGraph";
import SettingsModal from "./SettingsModal";

const TABS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "chat", label: "Agent Chat", icon: MessageSquare },
  { id: "analyst", label: "Data Analyst", icon: BarChart3 },
  { id: "flowchart", label: "Process Mapper", icon: GitBranch },
  { id: "graph", label: "Knowledge Graph", icon: Network },
];

const DEMO_PROMPTS = [
  "Summarize the hybrid retrieval pipeline and RRF scoring",
  "What are the 4 sequential release approval gates?",
  "Draw a flowchart of the incident escalation workflow",
  "Who won the 1998 World Cup?",
];

export default function CognosApp() {
  const [docs, setDocs] = useState<UploadedDoc[]>(() => createSampleDocuments());
  const [activeTab, setActiveTab] = useState<AppTab>("chat");
  const [mode, setMode] = useState<AgentMode>("strict");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ApiSettings>({
    provider: "auto",
    groqKey: "",
    geminiKey: "",
    critiqueLoops: 2,
    topK: 5,
  });
  const [serverProviders, setServerProviders] = useState({
    groqConfigured: false,
    geminiConfigured: false,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to **Cognos Agentic RAG Studio**. Three sample files are pre-loaded so you can test **Strict Vault** grounding, **Hybrid Research**, **Data Analytics**, **Process Flowcharts**, and the **Knowledge Graph** immediately — or drag and drop your own files in the sidebar.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      engine: "local",
      mode: "strict",
    },
  ]);
  const [input, setInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [liveSteps, setLiveSteps] = useState<PipelineStep[]>([]);

  // Upload & URL ingest state
  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [ingestingUrl, setIngestingUrl] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // Process Mapper tab state
  const [flowSourceDocId, setFlowSourceDocId] = useState<string>("sample-policy");
  const [flowCustomText, setFlowCustomText] = useState("");
  const [flowCode, setFlowCode] = useState(() =>
    generateFlowchartFromText(
      createSampleDocuments()[1]?.content || "",
      "AI Release Gates"
    )
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        if (data?.providers) setServerProviders(data.providers);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isRunning, liveSteps]);

  const activeDocsCount = docs.filter((d) => d.active).length;
  const totalChunks = docs.filter((d) => d.active).reduce((s, d) => s + d.chunks.length, 0);

  const flashNotice = (msg: string) => {
    setUploadNotice(msg);
    setTimeout(() => setUploadNotice(null), 3200);
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: UploadedDoc[] = [];

    for (const file of Array.from(fileList)) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "txt";
      const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const text = await file.text();

      if (ext === "csv") {
        const parsed = parseCsvText(text);
        added.push({
          id,
          name: file.name,
          type: "csv",
          size: file.size,
          content: text,
          chunks: chunkDocument(
            id,
            file.name,
            `Dataset ${file.name} columns: ${parsed.columns.join(", ")}. Rows: ${parsed.rows.length}.\n` +
              text.slice(0, 12000)
          ),
          active: true,
          uploadedAt: new Date().toISOString(),
          rows: parsed.rows,
          columns: parsed.columns,
        });
      } else {
        added.push({
          id,
          name: file.name,
          type: ext === "md" ? "md" : ext === "json" ? "json" : ext === "pdf" ? "pdf" : "txt",
          size: file.size,
          content: text,
          chunks: chunkDocument(id, file.name, text),
          active: true,
          uploadedAt: new Date().toISOString(),
        });
      }
    }

    setDocs((prev) => [...added, ...prev]);
    flashNotice(`Indexed ${added.length} file(s) locally`);
  };

  const handleUrlImport = async () => {
    const clean = urlInput.trim();
    if (!clean) return;
    setIngestingUrl(true);
    try {
      const resp = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to fetch URL");

      const id = `url-${Date.now()}`;
      const newDoc: UploadedDoc = {
        id,
        name: data.title.slice(0, 40) || clean,
        type: "url",
        size: data.text.length,
        content: data.text,
        chunks: chunkDocument(id, data.title || clean, data.text),
        active: true,
        uploadedAt: new Date().toISOString(),
      };
      setDocs((prev) => [newDoc, ...prev]);
      setUrlInput("");
      flashNotice(`Imported "${newDoc.name}"`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "URL import failed");
    } finally {
      setIngestingUrl(false);
    }
  };

  const toggleDocActive = (id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, active: !d.active } : d))
    );
  };

  const deleteDoc = (id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const sendMessage = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? input).trim();
    if (!query || isRunning) return;

    setActiveTab("chat");
    setInput("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsRunning(true);

    const startTime = performance.now();
    const steps: PipelineStep[] = [
      { id: "route", label: "Input Router", detail: `Mode: ${mode.toUpperCase()}`, status: "running" },
      { id: "retrieve", label: "Hybrid Retriever", detail: "Searching BM25 + semantic index…", status: "pending" },
      { id: "synth", label: "Synthesizer", detail: "Preparing grounded answer…", status: "pending" },
      { id: "critique", label: "Self-Critique", detail: `Quality loops: ${settings.critiqueLoops}`, status: "pending" },
    ];
    setLiveSteps([...steps]);

    await sleep(180);
    steps[0] = {
      ...steps[0],
      status: "done",
      durationMs: Math.round(performance.now() - startTime),
      detail: `${activeDocsCount} active doc(s) · ${mode === "strict" ? "Strict Vault" : "Hybrid"}`,
    };
    steps[1] = { ...steps[1], status: "running" };
    setLiveSteps([...steps]);

    const rStart = performance.now();
    const retrieved = retrieveHybridChunks(query, docs, settings.topK);
    await sleep(260);
    steps[1] = {
      ...steps[1],
      status: retrieved.length > 0 ? "done" : "warn",
      durationMs: Math.round(performance.now() - rStart),
      detail: `${retrieved.length} chunk(s) matched`,
    };
    steps[2] = { ...steps[2], status: "running" };
    setLiveSteps([...steps]);

    const sStart = performance.now();
    let finalText = "";
    let engine: ChatMessage["engine"] = "local";
    let confidence = 0.84;
    let mermaidCode: string | undefined;

    const shouldTryApi = settings.provider !== "local";
    if (shouldTryApi) {
      try {
        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            mode,
            provider: settings.provider,
            groqKey: settings.groqKey,
            geminiKey: settings.geminiKey,
            critiqueLoops: settings.critiqueLoops,
            context: retrieved.map((c) => ({
              filename: c.filename,
              page: c.page,
              text: c.text,
            })),
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.answer) {
          finalText = data.answer;
          engine = data.engine === "groq" ? "groq" : data.engine === "gemini" ? "gemini" : "local";
          confidence = retrieved.length > 0 ? 0.92 : mode === "strict" ? 0.18 : 0.72;
        }
      } catch {
        // Silently fall through to local grounded engine
      }
    }

    if (!finalText) {
      const localRes = synthesizeLocalAnswer(query, retrieved, mode);
      finalText = localRes.content;
      confidence = localRes.confidence;
      mermaidCode = localRes.mermaidCode;
      engine = "local";
    } else if (/flowchart|process|workflow|pipeline|diagram/i.test(query)) {
      mermaidCode = generateFlowchartFromText(
        retrieved.map((c) => c.text).join("\n"),
        query
      );
    }

    steps[2] = {
      ...steps[2],
      status: "done",
      durationMs: Math.round(performance.now() - sStart),
      detail: `Engine: ${engine.toUpperCase()}`,
    };
    steps[3] = { ...steps[3], status: "running" };
    setLiveSteps([...steps]);

    const cStart = performance.now();
    const critiques = runSelfCritique(finalText, retrieved, settings.critiqueLoops);
    await sleep(settings.critiqueLoops > 0 ? 220 : 80);
    steps[3] = {
      ...steps[3],
      status: "done",
      durationMs: Math.round(performance.now() - cStart),
      detail:
        critiques.length > 0
          ? `${critiques.length} round(s) · ${critiques[critiques.length - 1].verdict}`
          : "Skipped (0 loops)",
    };

    const totalLatency = Math.round(performance.now() - startTime);
    const msgId = `a-${Date.now()}`;

    // Insert empty assistant bubble and stream words smoothly
    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        role: "assistant",
        content: "",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        mode,
        engine,
        steps: [...steps],
        citations: retrieved,
        critiques,
        confidence,
        latencyMs: totalLatency,
        mermaidCode,
      },
    ]);
    setLiveSteps([]);

    const tokens = finalText.split(" ");
    let built = "";
    const stepSize = Math.max(2, Math.ceil(tokens.length / 28));
    for (let i = 0; i < tokens.length; i += stepSize) {
      built += (built ? " " : "") + tokens.slice(i, i + stepSize).join(" ");
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, content: built } : m))
      );
      await sleep(18);
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, content: finalText } : m))
    );
    setIsRunning(false);
  };

  const handleGenerateFlow = () => {
    const srcDoc = docs.find((d) => d.id === flowSourceDocId);
    const text = flowCustomText.trim() || srcDoc?.content || "";
    setFlowCode(generateFlowchartFromText(text, srcDoc?.name || "Workflow"));
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#05070d] bg-grid-dots overflow-hidden">
      {/* Ambient Animated Aurora Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="aurora-orb-1 absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-cyan-500/12 blur-[120px]" />
        <div className="aurora-orb-2 absolute bottom-0 right-0 w-[520px] h-[520px] rounded-full bg-indigo-500/14 blur-[130px]" />
      </div>

      {/* Main Shell */}
      <div className="relative z-10 flex flex-1 h-screen overflow-hidden">
        {/* Sidebar: Knowledge Base */}
        <AnimatePresence initial={false}>
          {sidebarOpen && (
            <motion.aside
              initial={{ x: -300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 28 }}
              className="w-[300px] shrink-0 h-full glass-panel border-r border-slate-800/80 flex flex-col z-20 fixed md:relative"
            >
              {/* Brand */}
              <div className="px-4 py-4 border-b border-slate-800/70 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-sm font-bold text-white tracking-tight">Cognos Studio</h1>
                    <p className="text-[11px] text-cyan-300/80">Agentic RAG v2.0</p>
                  </div>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>

              {/* Upload Zone */}
              <div className="p-3.5 space-y-3 overflow-y-auto flex-1">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-2xl border border-dashed p-4 text-center transition-all ${
                    dragOver
                      ? "border-cyan-400 bg-cyan-500/10 scale-[1.01]"
                      : "border-slate-700/80 hover:border-cyan-400/60 bg-slate-900/40"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".txt,.md,.csv,.json,.pdf"
                    onChange={(e) => handleFiles(e.target.files)}
                    className="hidden"
                  />
                  <Upload className="w-5 h-5 text-cyan-400 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-slate-200">
                    Drop files or click to upload
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    MD · TXT · CSV · JSON
                  </p>
                </div>

                {/* URL Importer */}
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleUrlImport()}
                      placeholder="Import public URL…"
                      className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <button
                    onClick={handleUrlImport}
                    disabled={ingestingUrl}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 transition disabled:opacity-50"
                  >
                    {ingestingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Add"}
                  </button>
                </div>

                <AnimatePresence>
                  {uploadNotice && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{uploadNotice}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Knowledge Base Header */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-indigo-400" />
                    Knowledge Base
                  </span>
                  <span className="text-[10px] text-slate-500 tabular-nums">
                    {activeDocsCount}/{docs.length} · {totalChunks} chunks
                  </span>
                </div>

                {/* Document List */}
                <div className="space-y-2">
                  <AnimatePresence>
                    {docs.map((doc) => (
                      <motion.div
                        key={doc.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className={`p-2.5 rounded-xl border transition ${
                          doc.active
                            ? "bg-slate-900/75 border-cyan-500/30"
                            : "bg-slate-950/40 border-slate-800/70 opacity-60"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <div className="p-1.5 rounded-lg bg-slate-800/80 shrink-0 mt-0.5">
                            {doc.type === "csv" ? (
                              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                            ) : doc.type === "url" ? (
                              <Globe className="w-3.5 h-3.5 text-violet-400" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-cyan-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-slate-200 truncate">
                              {doc.name}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {doc.chunks.length} chunks
                              {doc.rows ? ` · ${doc.rows.length} rows` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60">
                          <button
                            onClick={() => toggleDocActive(doc.id)}
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full transition ${
                              doc.active
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {doc.active ? "Active" : "Muted"}
                          </button>
                          <button
                            onClick={() => deleteDoc(doc.id)}
                            className="p-1 rounded text-slate-500 hover:text-rose-400 transition"
                            title="Remove document"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="p-3.5 border-t border-slate-800/70 space-y-2">
                <button
                  onClick={() => {
                    setMessages((prev) => prev.slice(0, 1));
                    setDocs(createSampleDocuments());
                    flashNotice("Reset to sample workspace");
                  }}
                  className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Workspace
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Content Area */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Top Bar */}
          <header className="px-4 md:px-6 py-3 glass-panel border-b border-slate-800/70 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {!sidebarOpen && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition"
                >
                  <Menu className="w-4 h-4" />
                </button>
              )}

              {/* Animated Tab Bar */}
              <nav className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80 overflow-x-auto">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        active ? "text-white" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeTabPill"
                          transition={{ type: "spring", stiffness: 360, damping: 28 }}
                          className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500/25 to-indigo-500/25 border border-cyan-400/35"
                        />
                      )}
                      <Icon className="w-3.5 h-3.5 relative z-10" />
                      <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Animated Strict / Hybrid Toggle */}
              <div className="hidden lg:flex items-center p-1 rounded-xl bg-slate-950/80 border border-slate-800">
                {(["strict", "hybrid"] as AgentMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`relative px-3 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
                      mode === m ? "text-white" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {mode === m && (
                      <motion.span
                        layoutId="modePill"
                        transition={{ type: "spring", stiffness: 380, damping: 28 }}
                        className={`absolute inset-0 rounded-lg ${
                          m === "strict"
                            ? "bg-emerald-500/20 border border-emerald-400/35"
                            : "bg-violet-500/20 border border-violet-400/35"
                        }`}
                      />
                    )}
                    {m === "strict" ? (
                      <Shield className="w-3 h-3 relative z-10 text-emerald-400" />
                    ) : (
                      <Zap className="w-3 h-3 relative z-10 text-violet-400" />
                    )}
                    <span className="relative z-10 capitalize">{m}</span>
                  </button>
                ))}
              </div>

              <button
                onClick={() => setSettingsOpen(true)}
                className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 text-slate-300 hover:text-white transition"
                title="Engine & API Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Dynamic Tab Content */}
          <div className="flex-1 overflow-y-auto px-4 md:px-6 py-5">
            <AnimatePresence mode="wait">
              {activeTab === "chat" && (
                <motion.div
                  key="tab-chat"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="max-w-4xl mx-auto flex flex-col min-h-full"
                >
                  {/* Status Banner */}
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full shimmer-badge border border-cyan-400/25 text-[11px] text-cyan-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {mode === "strict"
                        ? "Strict Vault — Citations Required"
                        : "Hybrid Research — Docs + Reasoning"}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Quality Loops: <strong className="text-cyan-300">{settings.critiqueLoops}</strong> · Top-K:{" "}
                      <strong className="text-violet-300">{settings.topK}</strong>
                    </span>
                  </div>

                  {/* Quick Demo Prompt Chips */}
                  {messages.length <= 1 && (
                    <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DEMO_PROMPTS.map((prompt, i) => (
                        <motion.button
                          key={prompt}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.06 }}
                          whileHover={{ scale: 1.015, y: -1 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => sendMessage(prompt)}
                          className="glass-card text-left px-4 py-3 rounded-2xl text-xs text-slate-300 hover:text-white hover:border-cyan-400/40 transition flex items-center justify-between gap-2"
                        >
                          <span>{prompt}</span>
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        </motion.button>
                      ))}
                    </div>
                  )}

                  {/* Message Stream */}
                  <div className="space-y-4 flex-1 pb-28">
                    {messages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 24 }}
                        className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        {msg.role === "assistant" && (
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow-md shadow-cyan-500/20">
                            <Bot className="w-4 h-4 text-white" />
                          </div>
                        )}

                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3.5 ${
                            msg.role === "user"
                              ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/25 border border-cyan-400/35 text-slate-100"
                              : "glass-card text-slate-200"
                          }`}
                        >
                          <div className="rag-prose text-sm">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {msg.content}
                            </ReactMarkdown>
                            {isRunning && msg.content === "" && (
                              <span className="inline-block w-2 h-4 bg-cyan-400 animate-pulse rounded-sm" />
                            )}
                          </div>

                          {msg.mermaidCode && (
                            <div className="mt-3">
                              <MermaidDiagram code={msg.mermaidCode} title="Generated Process Flowchart" />
                            </div>
                          )}

                          {msg.role === "assistant" && (
                            <PipelineTrace
                              steps={msg.steps}
                              citations={msg.citations}
                              critiques={msg.critiques}
                              confidence={msg.confidence}
                              latencyMs={msg.latencyMs}
                            />
                          )}

                          <div className="mt-2 flex items-center justify-between gap-3 text-[10px] text-slate-500">
                            <span>{msg.timestamp}</span>
                            {msg.engine && (
                              <span className="uppercase tracking-wider text-slate-400">
                                {msg.engine} engine
                              </span>
                            )}
                          </div>
                        </div>

                        {msg.role === "user" && (
                          <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-1">
                            <User className="w-4 h-4 text-slate-300" />
                          </div>
                        )}
                      </motion.div>
                    ))}

                    {/* Live Animated Agent Execution Strip */}
                    <AnimatePresence>
                      {isRunning && liveSteps.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="glass-card rounded-2xl p-3.5 max-w-2xl border border-cyan-500/30"
                        >
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {liveSteps.map((s) => (
                              <div
                                key={s.id}
                                className={`px-2.5 py-2 rounded-xl border text-[11px] transition ${
                                  s.status === "running"
                                    ? "bg-cyan-500/15 border-cyan-400/50 text-cyan-200"
                                    : s.status === "done"
                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                    : "bg-slate-900/60 border-slate-800 text-slate-500"
                                }`}
                              >
                                <div className="flex items-center gap-1.5 font-medium">
                                  {s.status === "running" ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : s.status === "done" ? (
                                    <CheckCircle2 className="w-3 h-3" />
                                  ) : (
                                    <span className="w-2 h-2 rounded-full bg-slate-600" />
                                  )}
                                  <span className="truncate">{s.label}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div ref={chatEndRef} />
                  </div>
                </motion.div>
              )}

              {activeTab === "analyst" && (
                <motion.div
                  key="tab-analyst"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="max-w-6xl mx-auto"
                >
                  <DataAnalystView docs={docs} />
                </motion.div>
              )}

              {activeTab === "flowchart" && (
                <motion.div
                  key="tab-flowchart"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="max-w-5xl mx-auto space-y-4"
                >
                  <div className="glass-card rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-white">
                          Process Mapper Studio
                        </h2>
                        <p className="text-xs text-slate-400">
                          Turn any document or workflow steps into an interactive Mermaid diagram.
                        </p>
                      </div>
                      <select
                        value={flowSourceDocId}
                        onChange={(e) => setFlowSourceDocId(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                      >
                        {docs.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      value={flowCustomText}
                      onChange={(e) => setFlowCustomText(e.target.value)}
                      rows={3}
                      placeholder="Optional: paste numbered steps or process text here (leave empty to map the selected document)…"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleGenerateFlow}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      Generate Flowchart
                    </motion.button>
                  </div>

                  <MermaidDiagram code={flowCode} title="Interactive Process Flowchart" />
                </motion.div>
              )}

              {activeTab === "graph" && (
                <motion.div
                  key="tab-graph"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="max-w-6xl mx-auto"
                >
                  <KnowledgeGraph docs={docs} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sticky Chat Composer (only on Chat tab) */}
          {activeTab === "chat" && (
            <div className="px-4 md:px-6 pb-4 pt-2 shrink-0 bg-gradient-to-t from-[#05070d] via-[#05070d]/95 to-transparent">
              <div className="max-w-4xl mx-auto glass-panel rounded-2xl p-2 flex items-center gap-2 border border-slate-700/70 focus-within:border-cyan-400/60 transition shadow-2xl">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                  placeholder={
                    mode === "strict"
                      ? "Ask strictly from your active documents…"
                      : "Ask anything across documents + hybrid reasoning…"
                  }
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  disabled={isRunning || !input.trim()}
                  onClick={() => sendMessage()}
                  className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-white disabled:opacity-40 shadow-lg shadow-cyan-500/20"
                  title="Send query"
                >
                  {isRunning ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </motion.button>
              </div>
            </div>
          )}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        serverProviders={serverProviders}
      />
    </div>
  );
}

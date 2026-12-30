"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileSearch,
  Loader2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { CritiqueRound, PipelineStep, ScoredChunk } from "@/lib/types";

interface PipelineTraceProps {
  steps?: PipelineStep[];
  citations?: ScoredChunk[];
  critiques?: CritiqueRound[];
  confidence?: number;
  latencyMs?: number;
}

export default function PipelineTrace({
  steps = [],
  citations = [],
  critiques = [],
  confidence,
  latencyMs,
}: PipelineTraceProps) {
  const [open, setOpen] = useState(false);

  if (steps.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-slate-700/50 bg-slate-950/60 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-900/60 transition"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-[11px] font-medium text-slate-300">
            Agent Trace ({steps.length} stages)
          </span>
          {confidence !== undefined && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
              {Math.round(confidence * 100)}% grounded
            </span>
          )}
          {citations.length > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
              {citations.length} chunks
            </span>
          )}
          {latencyMs !== undefined && (
            <span className="text-[10px] text-slate-500 tabular-nums">
              {latencyMs}ms
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-slate-800/80"
          >
            <div className="p-3.5 space-y-3">
              {/* Step nodes */}
              <div className="space-y-1.5">
                {steps.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-3 text-xs px-2.5 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800/70"
                  >
                    <div className="flex items-start gap-2">
                      {s.status === "done" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      ) : s.status === "running" ? (
                        <Loader2 className="w-3.5 h-3.5 text-cyan-400 mt-0.5 animate-spin shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <span className="font-medium text-slate-200">{s.label}</span>
                        <span className="text-slate-400 ml-2">{s.detail}</span>
                      </div>
                    </div>
                    {s.durationMs !== undefined && (
                      <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                        {s.durationMs}ms
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Self-Critique Rounds */}
              {critiques.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Self-Critique Verification
                  </div>
                  {critiques.map((c) => (
                    <div
                      key={c.round}
                      className="p-2.5 rounded-lg bg-violet-950/25 border border-violet-500/25 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-violet-200">
                          Round {c.round} — {c.verdict}
                        </span>
                        <span className="text-[10px] text-violet-300 tabular-nums">
                          Grounding {c.groundingScore}% · {c.citationCount} citations
                        </span>
                      </div>
                      <p className="text-slate-400 text-[11px]">{c.summary}</p>
                      {c.issues.map((issue, idx) => (
                        <p key={idx} className="text-amber-300 text-[11px]">
                          • {issue}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {/* Retrieved Chunks */}
              {citations.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                    <FileSearch className="w-3.5 h-3.5" />
                    Retrieved Context Chunks
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {citations.map((chunk) => (
                      <div
                        key={chunk.id}
                        className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-cyan-300 truncate">
                            {chunk.filename} (p.{chunk.page})
                          </span>
                          <span className="text-emerald-300 tabular-nums shrink-0">
                            {Math.round(chunk.score * 100)}%
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-400 to-violet-400"
                            style={{ width: `${Math.round(chunk.score * 100)}%` }}
                          />
                        </div>
                        <p className="text-slate-400 line-clamp-3">{chunk.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

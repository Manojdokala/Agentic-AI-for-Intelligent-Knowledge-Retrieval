"use client";

import { motion, AnimatePresence } from "framer-motion";
import { KeyRound, Sliders, X } from "lucide-react";
import { ApiSettings } from "@/lib/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: ApiSettings;
  onChange: (next: ApiSettings) => void;
  serverProviders: { groqConfigured: boolean; geminiConfigured: boolean };
}

export default function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  serverProviders,
}: SettingsModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg glass-panel rounded-2xl p-6 shadow-2xl border border-slate-700/60"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/25">
                  <Sliders className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">Engine & Agent Settings</h2>
                  <p className="text-xs text-slate-400">
                    Works instantly in Local mode or connects to Groq / Gemini.
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1.5">
                  Inference Provider
                </label>
                <select
                  value={settings.provider}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      provider: e.target.value as ApiSettings["provider"],
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="auto">Auto (Server Env → Local Engine)</option>
                  <option value="groq">Groq — Llama 3.3 70B</option>
                  <option value="gemini">Google Gemini 2.0 Flash</option>
                  <option value="local">Local Grounded Engine (Zero API Cost)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-300 flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1">
                      <KeyRound className="w-3 h-3 text-cyan-400" /> Groq Key
                    </span>
                    {serverProviders.groqConfigured && (
                      <span className="text-[10px] text-emerald-400">Env active</span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={settings.groqKey}
                    onChange={(e) => onChange({ ...settings, groqKey: e.target.value })}
                    placeholder="gsk_..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-700/70 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-300 flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1">
                      <KeyRound className="w-3 h-3 text-violet-400" /> Gemini Key
                    </span>
                    {serverProviders.geminiConfigured && (
                      <span className="text-[10px] text-emerald-400">Env active</span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={settings.geminiKey}
                    onChange={(e) => onChange({ ...settings, geminiKey: e.target.value })}
                    placeholder="AIza..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-700/70 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Self-Critique Quality Loops</span>
                    <span className="text-cyan-300 font-semibold tabular-nums">
                      {settings.critiqueLoops}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    value={settings.critiqueLoops}
                    onChange={(e) =>
                      onChange({ ...settings, critiqueLoops: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Top-K Retrieved Chunks</span>
                    <span className="text-violet-300 font-semibold tabular-nums">
                      {settings.topK}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    value={settings.topK}
                    onChange={(e) =>
                      onChange({ ...settings, topK: Number(e.target.value) })
                    }
                    className="w-full accent-violet-400"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-xs font-semibold text-white hover:opacity-95 transition"
              >
                Save & Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Network, Sparkles, Tag } from "lucide-react";
import { GraphNode, UploadedDoc } from "@/lib/types";
import { buildKnowledgeGraph } from "@/lib/ragEngine";

interface KnowledgeGraphProps {
  docs: UploadedDoc[];
}

export default function KnowledgeGraph({ docs }: KnowledgeGraphProps) {
  const { nodes, links } = useMemo(() => buildKnowledgeGraph(docs), [docs]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selected, setSelected] = useState<GraphNode | null>(null);

  const layout = useMemo(() => {
    const width = 820;
    const height = 480;
    const cx = width / 2;
    const cy = height / 2;
    const positions = new Map<string, { x: number; y: number }>();

    const docNodes = nodes.filter((n) => n.group === "document");
    const otherNodes = nodes.filter((n) => n.group !== "document");

    docNodes.forEach((n, i) => {
      if (docNodes.length === 1) {
        positions.set(n.id, { x: cx, y: cy });
      } else {
        const angle = (i / docNodes.length) * Math.PI * 2 - Math.PI / 2;
        positions.set(n.id, {
          x: cx + Math.cos(angle) * 95,
          y: cy + Math.sin(angle) * 85,
        });
      }
    });

    otherNodes.forEach((n, i) => {
      const ring = n.group === "concept" ? 158 : 206;
      const angle = (i / Math.max(1, otherNodes.length)) * Math.PI * 2;
      const wobble = i % 2 === 0 ? 12 : -12;
      positions.set(n.id, {
        x: cx + Math.cos(angle) * (ring + wobble),
        y: cy + Math.sin(angle) * (ring * 0.88),
      });
    });

    return { width, height, positions };
  }, [nodes]);

  const connectedIds = useMemo(() => {
    if (!hoveredId) return null;
    const s = new Set<string>([hoveredId]);
    for (const l of links) {
      if (l.source === hoveredId) s.add(l.target);
      if (l.target === hoveredId) s.add(l.source);
    }
    return s;
  }, [hoveredId, links]);

  if (nodes.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center">
        <Network className="w-10 h-10 text-slate-500 mx-auto mb-3" />
        <p className="text-slate-300 font-medium">No active documents to map</p>
        <p className="text-xs text-slate-500 mt-1">
          Upload or enable documents in the Knowledge Base sidebar to build the live Knowledge Graph.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
      <div className="glass-card rounded-2xl p-4 overflow-hidden relative">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-semibold text-white">Entity & Concept Graph</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
              {nodes.length} nodes · {links.length} links
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Documents
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-400" /> Shared Concepts
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Entities
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-[460px] select-none"
        >
          <defs>
            <radialGradient id="nodeGlowCyan" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="nodeGlowViolet" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Animated edges */}
          {links.map((l, idx) => {
            const p1 = layout.positions.get(l.source);
            const p2 = layout.positions.get(l.target);
            if (!p1 || !p2) return null;
            const active =
              !connectedIds ||
              (connectedIds.has(l.source) && connectedIds.has(l.target));
            return (
              <motion.line
                key={`${l.source}-${l.target}-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={active ? (l.weight > 1 ? "#a78bfa" : "#38bdf8") : "#334155"}
                strokeOpacity={active ? (hoveredId ? 0.8 : 0.28) : 0.08}
                strokeWidth={active && hoveredId ? 1.8 : 1.1}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: Math.min(idx * 0.015, 0.4) }}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((n, idx) => {
            const pos = layout.positions.get(n.id);
            if (!pos) return null;
            const isDimmed = connectedIds && !connectedIds.has(n.id);
            const isSelected = selected?.id === n.id;
            const color =
              n.group === "document"
                ? "#38bdf8"
                : n.group === "concept"
                ? "#a78bfa"
                : "#34d399";
            const radius =
              n.group === "document" ? 22 : Math.min(16, 8 + n.weight * 1.1);

            return (
              <motion.g
                key={n.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                initial={{ opacity: 0, scale: 0.3 }}
                animate={{
                  opacity: isDimmed ? 0.2 : 1,
                  scale: isSelected || hoveredId === n.id ? 1.15 : 1,
                }}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: Math.min(idx * 0.02, 0.35) }}
                onMouseEnter={() => setHoveredId(n.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setSelected(n)}
                className="cursor-pointer"
              >
                <circle r={radius + 14} fill={n.group === "concept" ? "url(#nodeGlowViolet)" : "url(#nodeGlowCyan)"} />
                <circle
                  r={radius}
                  fill="#0b1120"
                  stroke={color}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <text
                  y={radius + 14}
                  textAnchor="middle"
                  fill={isDimmed ? "#475569" : "#e2e8f0"}
                  fontSize={n.group === "document" ? "11.5" : "10.5"}
                  fontWeight={n.group === "document" ? "600" : "500"}
                >
                  {n.label.length > 22 ? `${n.label.slice(0, 20)}…` : n.label}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* Side Inspector */}
      <div className="glass-card rounded-2xl p-4 flex flex-col">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          Node Inspector
        </div>
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60">
                  {selected.group === "document" ? (
                    <FileText className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <Tag className="w-4 h-4 text-violet-400" />
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-white break-all">
                    {selected.label}
                  </h4>
                  <span className="text-[11px] capitalize text-slate-400">
                    {selected.group} · weight {selected.weight}
                  </span>
                </div>
              </div>
              {selected.snippet && (
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
                  {selected.snippet}…
                </div>
              )}
              <div className="text-[11px] text-slate-400">
                Connected links:{" "}
                <span className="text-cyan-300 font-semibold">
                  {
                    links.filter(
                      (l) => l.source === selected.id || l.target === selected.id
                    ).length
                  }
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xs text-slate-500 leading-relaxed my-auto text-center py-8"
            >
              Hover any node to highlight its neighborhood, or click to inspect its source snippet and weight.
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

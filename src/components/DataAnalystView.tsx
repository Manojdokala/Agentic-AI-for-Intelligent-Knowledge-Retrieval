"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Sparkles, Table2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { UploadedDoc } from "@/lib/types";
import { analyzeDataset } from "@/lib/dataAnalyst";

const PALETTE = ["#38bdf8", "#818cf8", "#a78bfa", "#34d399", "#fbbf24", "#f472b6"];

interface DataAnalystViewProps {
  docs: UploadedDoc[];
}

export default function DataAnalystView({ docs }: DataAnalystViewProps) {
  const csvDocs = useMemo(
    () => docs.filter((d) => d.type === "csv" && d.rows && d.rows.length > 0),
    [docs]
  );

  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [query, setQuery] = useState("Show revenue by product and monthly trend");
  const [activeQuery, setActiveQuery] = useState("Show revenue by product and monthly trend");

  const activeDoc =
    csvDocs.find((d) => d.id === selectedDocId) || csvDocs[0] || null;

  const summary = useMemo(
    () => (activeDoc ? analyzeDataset(activeDoc, activeQuery) : null),
    [activeDoc, activeQuery]
  );

  if (!activeDoc || !summary) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center">
        <BarChart3 className="w-10 h-10 text-slate-500 mx-auto mb-3" />
        <p className="text-slate-200 font-medium">No CSV dataset loaded</p>
        <p className="text-xs text-slate-500 mt-1">
          Upload a `.csv` file in the Knowledge Base sidebar to launch interactive charts and profiling.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Query bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <select
          value={activeDoc.id}
          onChange={(e) => setSelectedDocId(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
        >
          {csvDocs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.rows?.length || 0} rows)
            </option>
          ))}
        </select>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && setActiveQuery(query)}
          placeholder="Ask e.g. 'revenue by region', 'orders by product', 'refunds trend'..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700/60 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
        />

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setActiveQuery(query)}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-sm font-medium text-white shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Analyze
        </motion.button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summary.metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="glass-card rounded-2xl p-4"
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-400">{m.label}</p>
            <p className="text-2xl font-bold text-white mt-1 tabular-nums">{m.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Narrative */}
      <div className="glass-card rounded-2xl p-4 border-l-2 border-l-cyan-400">
        <div className="rag-prose text-sm text-slate-200">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{summary.narrative}</ReactMarkdown>
        </div>
      </div>

      {/* Interactive Recharts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {summary.charts.map((chart, idx) => (
          <motion.div
            key={`${chart.id}-${activeQuery}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.07 }}
            className="glass-card rounded-2xl p-4"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              {chart.title}
            </h3>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chart.type === "bar" ? (
                  <BarChart data={chart.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey={chart.xKey} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid rgba(56,189,248,0.3)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey={chart.yKey} radius={[8, 8, 0, 0]}>
                      {chart.data.map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : chart.type === "pie" ? (
                  <PieChart>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid rgba(167,139,250,0.35)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Pie
                      data={chart.data}
                      dataKey={chart.yKey}
                      nameKey={chart.xKey}
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {chart.data.map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                ) : chart.type === "area" ? (
                  <AreaChart data={chart.data}>
                    <defs>
                      <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey={chart.xKey} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid rgba(56,189,248,0.3)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey={chart.yKey}
                      stroke="#38bdf8"
                      strokeWidth={2.5}
                      fill="url(#areaGrad)"
                    />
                  </AreaChart>
                ) : (
                  <LineChart data={chart.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey={chart.xKey} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid rgba(129,140,248,0.35)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey={chart.yKey}
                      stroke="#a78bfa"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#a78bfa" }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Preview Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800/80 text-xs font-semibold text-slate-300">
          <Table2 className="w-4 h-4 text-emerald-400" />
          Dataset Preview (first {summary.table.length} rows)
        </div>
        <div className="overflow-x-auto max-h-[280px]">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/80 text-slate-400 sticky top-0">
              <tr>
                {summary.columns.map((col) => (
                  <th key={col} className="px-4 py-2.5 font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {summary.table.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-800/40 transition">
                  {summary.columns.map((col) => (
                    <td key={col} className="px-4 py-2 text-slate-300 whitespace-nowrap tabular-nums">
                      {String(row[col] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

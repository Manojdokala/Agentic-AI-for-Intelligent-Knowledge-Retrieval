"use client";

import { useEffect, useId, useState } from "react";
import { motion } from "framer-motion";
import { Check, Code2, Copy, Eye, ZoomIn, ZoomOut } from "lucide-react";

interface MermaidDiagramProps {
  code: string;
  title?: string;
}

export default function MermaidDiagram({ code, title }: MermaidDiagramProps) {
  const uid = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "loose",
          themeVariables: {
            primaryColor: "#1e293b",
            primaryTextColor: "#f1f5f9",
            primaryBorderColor: "#38bdf8",
            lineColor: "#818cf8",
            secondaryColor: "#172033",
            tertiaryColor: "#0f172a",
            fontFamily: "Inter, sans-serif",
          },
        });
        const clean = code
          .replace(/```mermaid/gi, "")
          .replace(/```/g, "")
          .trim();
        const { svg: rendered } = await mermaid.render(`m-${uid}-${Date.now()}`, clean);
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to render diagram");
        }
      }
    }
    if (code.trim()) render();
    return () => {
      cancelled = true;
    };
  }, [code, uid]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-slate-700/50 bg-[#090d19]/90 overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/50">
        <span className="text-xs font-medium text-cyan-300 tracking-wide">
          {title || "Interactive Mermaid Flowchart"}
        </span>
        <div className="flex items-center gap-1.5">
          {!showCode && (
            <>
              <button
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            onClick={() => setShowCode((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            {showCode ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            {showCode ? "Preview" : "Code"}
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {showCode ? (
        <pre className="p-4 text-xs font-mono text-sky-200 overflow-x-auto leading-relaxed">
          {code}
        </pre>
      ) : error ? (
        <div className="p-4 text-xs text-amber-300">
          Diagram syntax note: {error}
          <pre className="mt-2 p-3 rounded-xl bg-slate-950 text-slate-300 overflow-x-auto">
            {code}
          </pre>
        </div>
      ) : (
        <div className="p-5 overflow-auto flex justify-center min-h-[220px] items-center">
          {svg ? (
            <div
              style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
              className="transition-transform duration-200 [&_svg]:max-w-full"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <div className="text-xs text-slate-400 animate-pulse">Rendering diagram…</div>
          )}
        </div>
      )}
    </motion.div>
  );
}

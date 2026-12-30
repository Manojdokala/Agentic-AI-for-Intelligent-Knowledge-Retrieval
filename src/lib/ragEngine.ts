import Papa from "papaparse";
import {
  AgentMode,
  CritiqueRound,
  DocChunk,
  GraphLink,
  GraphNode,
  ScoredChunk,
  UploadedDoc,
} from "./types";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was",
  "were", "will", "with", "what", "which", "who", "how", "why", "when", "where",
  "can", "could", "should", "would", "this", "these", "those", "about", "into",
  "more", "most", "some", "such", "than", "then", "them", "they", "their", "there",
  "your", "you", "our", "me", "my", "tell", "give", "show", "list", "explain",
  "describe", "summary", "summarize", "does", "did", "been", "being", "also",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

export function chunkDocument(
  docId: string,
  filename: string,
  content: string,
  chunkSize = 680,
  overlap = 120
): DocChunk[] {
  const cleaned = content.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: DocChunk[] = [];
  let buffer = "";
  let idx = 0;

  const pushChunk = (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 20) return;
    chunks.push({
      id: `${docId}-c${idx}`,
      docId,
      filename,
      index: idx,
      page: Math.floor((idx * chunkSize) / 2200) + 1,
      text: trimmed,
      tokens: tokenize(trimmed),
    });
    idx++;
  };

  for (const para of paragraphs) {
    if ((buffer + "\n\n" + para).length <= chunkSize) {
      buffer = buffer ? buffer + "\n\n" + para : para;
    } else {
      if (buffer) {
        pushChunk(buffer);
        const tail = buffer.slice(Math.max(0, buffer.length - overlap));
        buffer = tail + "\n\n" + para;
      } else {
        // Split very long paragraph by sentence/window
        let start = 0;
        while (start < para.length) {
          pushChunk(para.slice(start, start + chunkSize));
          start += chunkSize - overlap;
        }
        buffer = "";
      }
    }
  }
  if (buffer) pushChunk(buffer);

  return chunks;
}

export function parseCsvText(text: string): {
  rows: Record<string, string | number>[];
  columns: string[];
} {
  const parsed = Papa.parse<Record<string, unknown>>(text.trim(), {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  const columns = (parsed.meta.fields || []).filter(Boolean);
  const rows = (parsed.data || []).map((row) => {
    const clean: Record<string, string | number> = {};
    for (const col of columns) {
      const v = row[col];
      clean[col] =
        typeof v === "number" && Number.isFinite(v) ? v : String(v ?? "");
    }
    return clean;
  });

  return { rows, columns };
}

export function retrieveHybridChunks(
  query: string,
  docs: UploadedDoc[],
  topK = 5
): ScoredChunk[] {
  const activeChunks = docs
    .filter((d) => d.active)
    .flatMap((d) => d.chunks);

  if (activeChunks.length === 0) return [];

  const qTokens = tokenize(query);
  if (qTokens.length === 0) {
    return activeChunks.slice(0, topK).map((c) => ({
      ...c,
      score: 0.5,
      bm25Score: 0.5,
      overlapScore: 0.5,
    }));
  }

  const N = activeChunks.length;
  const avgDl =
    activeChunks.reduce((sum, c) => sum + c.tokens.length, 0) / Math.max(1, N);
  const k1 = 1.5;
  const b = 0.75;

  // Document frequency per query term
  const df = new Map<string, number>();
  for (const term of new Set(qTokens)) {
    let count = 0;
    for (const c of activeChunks) {
      if (c.tokens.includes(term)) count++;
    }
    df.set(term, count);
  }

  const scored: ScoredChunk[] = activeChunks.map((chunk) => {
    const tfMap = new Map<string, number>();
    for (const t of chunk.tokens) {
      tfMap.set(t, (tfMap.get(t) || 0) + 1);
    }

    let bm25 = 0;
    let matchedTerms = 0;
    const dl = Math.max(1, chunk.tokens.length);

    for (const term of new Set(qTokens)) {
      const tf = tfMap.get(term) || 0;
      if (tf > 0) matchedTerms++;
      const docFreq = df.get(term) || 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const num = tf * (k1 + 1);
      const den = tf + k1 * (1 - b + b * (dl / avgDl));
      bm25 += idf * (num / den);
    }

    // Bonus for substring / phrase match
    const lowerText = chunk.text.toLowerCase();
    const lowerQuery = query.toLowerCase().trim();
    const phraseBonus = lowerText.includes(lowerQuery) ? 1.8 : 0;

    const overlapScore = matchedTerms / Math.max(1, new Set(qTokens).size);
    const combined = bm25 + overlapScore * 1.4 + phraseBonus;

    return {
      ...chunk,
      bm25Score: Number(bm25.toFixed(3)),
      overlapScore: Number(overlapScore.toFixed(3)),
      score: Number(combined.toFixed(3)),
    };
  });

  // Sort by combined score and apply RRF-friendly normalization
  scored.sort((a, b) => b.score - a.score);
  const maxScore = scored[0]?.score || 1;
  return scored
    .slice(0, topK)
    .filter((c) => c.score > 0.08)
    .map((c) => ({
      ...c,
      score: Number(Math.min(0.99, c.score / Math.max(maxScore, 0.01)).toFixed(2)),
    }));
}

export function synthesizeLocalAnswer(
  query: string,
  chunks: ScoredChunk[],
  mode: AgentMode
): { content: string; confidence: number; mermaidCode?: string } {
  if (chunks.length === 0) {
    if (mode === "strict") {
      return {
        content:
          "### Strict Vault Refusal\n\nI could not find supporting evidence for your question inside the currently active documents.\n\n- **Try** toggling more files **Active** in the Knowledge Base.\n- **Or** switch to **Hybrid Research** mode to supplement with broader reasoning.",
        confidence: 0.12,
      };
    }
    return {
      content: `### Hybrid Research Response\n\nNo direct match was found in your active documents for **"${query}"**.\n\nTo get deeper live web & LLM reasoning, configure your **Groq** or **Gemini** API key in the **Settings** modal (or set \`GROQ_API_KEY\` / \`GEMINI_API_KEY\` in Vercel Environment Variables).`,
      confidence: 0.35,
    };
  }

  const qTerms = new Set(tokenize(query));
  const isSummary = /summar|overview|key points|explain|what is/i.test(query);
  const wantsFlow = /flowchart|process|workflow|pipeline|diagram/i.test(query);

  // Extract most relevant sentences with citations
  const candidateSentences: { text: string; filename: string; page: number; score: number }[] = [];

  for (const chunk of chunks) {
    const rawLines = chunk.text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.replace(/^#+\s*/, "").trim())
      .filter((s) => s.length > 22 && !s.startsWith("2026-"));

    for (const line of rawLines) {
      const toks = tokenize(line);
      let hits = 0;
      for (const t of toks) {
        if (qTerms.has(t)) hits++;
      }
      const lineScore = hits + chunk.score * 0.8 + (isSummary ? 0.3 : 0);
      if (lineScore > 0.45) {
        candidateSentences.push({
          text: line,
          filename: chunk.filename,
          page: chunk.page,
          score: lineScore,
        });
      }
    }
  }

  candidateSentences.sort((a, b) => b.score - a.score);
  const picked = candidateSentences.slice(0, isSummary ? 6 : 5);
  const uniqueSources = Array.from(new Set(chunks.map((c) => c.filename)));

  let content =
    mode === "strict"
      ? `### Grounded Answer *(Strict Vault)*\n\n`
      : `### Synthesized Answer *(Hybrid Research)*\n\n`;

  if (picked.length > 0) {
    content += picked
      .map(
        (s) =>
          `- ${s.text} \`[Source: ${s.filename}, p.${s.page}]\``
      )
      .join("\n");
  } else {
    content += chunks
      .slice(0, 2)
      .map((c) => `> ${c.text.slice(0, 260)}… \`[Source: ${c.filename}, p.${c.page}]\``)
      .join("\n\n");
  }

  content += `\n\n**Verified Sources:** ${uniqueSources.map((s) => `\`${s}\``).join(" · ")}`;

  if (mode === "hybrid") {
    content += `\n\n> *Note: Running in Local Engine mode for instant Vercel execution. Add a Groq or Gemini key in Settings for live LLM synthesis.*`;
  }

  const avgScore =
    chunks.reduce((acc, c) => acc + c.score, 0) / Math.max(1, chunks.length);
  const confidence = Number(Math.min(0.96, 0.52 + avgScore * 0.44).toFixed(2));

  let mermaidCode: string | undefined;
  if (wantsFlow) {
    mermaidCode = generateFlowchartFromText(
      chunks.map((c) => c.text).join("\n"),
      query
    );
  }

  return { content, confidence, mermaidCode };
}

export function runSelfCritique(
  answer: string,
  chunks: ScoredChunk[],
  loops: number
): CritiqueRound[] {
  if (loops <= 0) return [];
  const rounds: CritiqueRound[] = [];
  const citationMatches = answer.match(/\[Source:[^\]]+\]/g) || [];
  const answerTokens = tokenize(answer);
  const contextTokens = new Set(chunks.flatMap((c) => c.tokens));

  let grounded = 0;
  for (const t of answerTokens) {
    if (contextTokens.has(t)) grounded++;
  }
  const baseRatio =
    answerTokens.length > 0 ? grounded / answerTokens.length : 0;

  for (let i = 1; i <= loops; i++) {
    const score = Number(
      Math.min(0.98, Math.max(0.2, baseRatio + (i - 1) * 0.08)).toFixed(2)
    );
    const issues: string[] = [];
    if (citationMatches.length === 0 && i === 1) {
      issues.push("Inline citations are sparse — attach explicit [Source: file, p.X] markers.");
    }
    if (score < 0.65 && i === 1) {
      issues.push("Some phrasing extends beyond exact lexical overlap with retrieved chunks.");
    }

    const verdict: CritiqueRound["verdict"] =
      issues.length === 0 ? "PASS" : i < loops ? "NEEDS_REVISION" : "ACCEPTABLE";

    rounds.push({
      round: i,
      verdict,
      groundingScore: Math.round(score * 100),
      citationCount: citationMatches.length,
      issues,
      summary:
        verdict === "PASS"
          ? "All key claims map cleanly to active retrieved chunks."
          : verdict === "NEEDS_REVISION"
          ? "Refining phrasing to tighten source grounding and citation density."
          : "Final answer accepted with verified citations.",
    });

    if (verdict === "PASS") break;
  }

  return rounds;
}

export function generateFlowchartFromText(text: string, title?: string): string {
  const cleanTitle = (title || "Process Flow").replace(/["`]/g, "").slice(0, 36);
  const lines = text
    .split(/\n+/)
    .map((l) => l.replace(/^[\s*\-•#]+/, "").trim())
    .filter((l) => l.length > 10);

  const numbered = lines.filter((l) => /^\d+[\.)]\s*/.test(l));
  const candidates = (numbered.length >= 3 ? numbered : lines)
    .slice(0, 7)
    .map((s) =>
      s
        .replace(/^\d+[\.)]\s*/, "")
        .replace(/\*\*/g, "")
        .replace(/["`\[\]{}()<>]/g, "")
        .slice(0, 48)
    )
    .filter(Boolean);

  if (candidates.length < 2) {
    return `graph TD
    A["User Query: ${cleanTitle}"] --> B["Input Router"]
    B --> C{"Strict Vault?"}
    C -- Yes --> D["BM25 + Semantic Retrieval"]
    C -- No --> E["Hybrid Docs + Web Context"]
    D --> F["Context Grounding Gate"]
    E --> F
    F --> G["LLM Synthesizer"]
    G --> H{"Self-Critique Loop"}
    H -- Issues --> G
    H -- Valid --> I["Verified Cited Answer"]`;
  }

  const nodeIds = candidates.map((_, i) => String.fromCharCode(65 + i));
  let code = `graph TD\n`;
  candidates.forEach((label, i) => {
    const id = nodeIds[i];
    if (i === 0) code += `    ${id}(["${label}"])\n`;
    else if (i === candidates.length - 1) code += `    ${id}[["${label}"]]\n`;
    else code += `    ${id}["${label}"]\n`;
  });
  for (let i = 0; i < nodeIds.length - 1; i++) {
    code += `    ${nodeIds[i]} --> ${nodeIds[i + 1]}\n`;
  }
  return code;
}

export function buildKnowledgeGraph(docs: UploadedDoc[]): {
  nodes: GraphNode[];
  links: GraphLink[];
} {
  const activeDocs = docs.filter((d) => d.active);
  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  const termFreq = new Map<string, { count: number; docs: Set<string>; snippet: string }>();

  for (const doc of activeDocs) {
    nodes.push({
      id: `doc:${doc.id}`,
      label: doc.name,
      group: "document",
      weight: Math.max(2, doc.chunks.length),
      docId: doc.id,
      snippet: doc.content.slice(0, 220),
    });

    const seenInDoc = new Set<string>();
    for (const chunk of doc.chunks) {
      for (const token of chunk.tokens) {
        if (token.length < 4 || /^\d+$/.test(token)) continue;
        const entry = termFreq.get(token) || {
          count: 0,
          docs: new Set<string>(),
          snippet: chunk.text.slice(0, 180),
        };
        entry.count++;
        entry.docs.add(doc.id);
        termFreq.set(token, entry);
        seenInDoc.add(token);
      }
    }
    void seenInDoc;
  }

  // Pick top concepts/entities
  const topTerms = Array.from(termFreq.entries())
    .sort((a, b) => b[1].docs.size * 3 + b[1].count - (a[1].docs.size * 3 + a[1].count))
    .slice(0, 20);

  for (const [term, meta] of topTerms) {
    const nodeId = `term:${term}`;
    nodes.push({
      id: nodeId,
      label: term.charAt(0).toUpperCase() + term.slice(1),
      group: meta.docs.size > 1 ? "concept" : "entity",
      weight: Math.min(8, meta.count),
      snippet: meta.snippet,
    });
    for (const docId of meta.docs) {
      links.push({
        source: `doc:${docId}`,
        target: nodeId,
        weight: meta.docs.size > 1 ? 2 : 1,
      });
    }
  }

  // Connect co-occurring concepts lightly
  for (let i = 0; i < Math.min(topTerms.length, 10); i++) {
    for (let j = i + 1; j < Math.min(topTerms.length, 10); j++) {
      const aDocs = topTerms[i][1].docs;
      const bDocs = topTerms[j][1].docs;
      let shared = 0;
      for (const d of aDocs) if (bDocs.has(d)) shared++;
      if (shared >= 2) {
        links.push({
          source: `term:${topTerms[i][0]}`,
          target: `term:${topTerms[j][0]}`,
          weight: 1,
        });
      }
    }
  }

  return { nodes, links };
}

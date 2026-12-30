import { AnalysisSummary, ChartSpec, UploadedDoc } from "./types";

function formatNumber(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function analyzeDataset(doc: UploadedDoc, query: string): AnalysisSummary {
  const rows = doc.rows || [];
  const columns = doc.columns || [];

  if (rows.length === 0 || columns.length === 0) {
    return {
      headline: "No tabular rows detected",
      narrative: "Upload a CSV file with headers to run interactive analysis and charts.",
      metrics: [],
      charts: [],
      table: [],
      columns: [],
    };
  }

  const numericCols = columns.filter((col) =>
    rows.some((r) => typeof r[col] === "number" && Number.isFinite(r[col] as number))
  );
  const categoryCols = columns.filter((col) => !numericCols.includes(col));

  // Pick metric column matching query or first numeric
  const qLower = query.toLowerCase();
  const primaryMetric =
    numericCols.find((c) => qLower.includes(c.toLowerCase().replace(/_/g, " "))) ||
    numericCols.find((c) => qLower.includes(c.toLowerCase())) ||
    numericCols[0];

  const secondaryMetric =
    numericCols.find((c) => c !== primaryMetric) || primaryMetric;

  // Pick group column matching query or first category
  const primaryGroup =
    categoryCols.find((c) => qLower.includes(c.toLowerCase())) ||
    categoryCols.find((c) => /product|region|category|name|month/i.test(c)) ||
    categoryCols[0] ||
    columns[0];

  const timeCol = categoryCols.find((c) => /month|date|year|week|day/i.test(c));

  // Compute summary metrics
  const sum = (col: string) =>
    rows.reduce((acc, r) => acc + (typeof r[col] === "number" ? (r[col] as number) : 0), 0);

  const avg = (col: string) => sum(col) / Math.max(1, rows.length);

  const metrics: AnalysisSummary["metrics"] = [
    { label: "Total Rows", value: String(rows.length) },
    { label: "Columns", value: String(columns.length) },
  ];

  if (primaryMetric) {
    metrics.push({
      label: `Total ${primaryMetric.replace(/_/g, " ")}`,
      value: formatNumber(sum(primaryMetric)),
    });
    metrics.push({
      label: `Avg ${primaryMetric.replace(/_/g, " ")}`,
      value: formatNumber(avg(primaryMetric)),
    });
  }

  // Group aggregation for bar & pie
  const groupTotals = new Map<string, number>();
  for (const r of rows) {
    const key = String(r[primaryGroup] ?? "Unknown");
    const val = primaryMetric && typeof r[primaryMetric] === "number" ? (r[primaryMetric] as number) : 1;
    groupTotals.set(key, (groupTotals.get(key) || 0) + val);
  }

  const barData = Array.from(groupTotals.entries())
    .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  const charts: ChartSpec[] = [];

  if (primaryMetric && barData.length > 0) {
    charts.push({
      id: "bar-primary",
      title: `${primaryMetric.replace(/_/g, " ")} by ${primaryGroup.replace(/_/g, " ")}`,
      type: "bar",
      xKey: "name",
      yKey: "value",
      data: barData,
    });
    charts.push({
      id: "pie-share",
      title: `Share of ${primaryMetric.replace(/_/g, " ")}`,
      type: "pie",
      xKey: "name",
      yKey: "value",
      data: barData.slice(0, 6),
    });
  }

  // Time trend chart if date/month column exists
  if (timeCol && primaryMetric) {
    const timeTotals = new Map<string, number>();
    for (const r of rows) {
      const k = String(r[timeCol] ?? "");
      const v = typeof r[primaryMetric] === "number" ? (r[primaryMetric] as number) : 0;
      timeTotals.set(k, (timeTotals.get(k) || 0) + v);
    }
    const lineData = Array.from(timeTotals.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => a.name.localeCompare(b.name));

    charts.push({
      id: "area-trend",
      title: `${primaryMetric.replace(/_/g, " ")} trend over ${timeCol.replace(/_/g, " ")}`,
      type: "area",
      xKey: "name",
      yKey: "value",
      data: lineData,
    });
  }

  // Secondary metric chart if available
  if (secondaryMetric && secondaryMetric !== primaryMetric) {
    const secTotals = new Map<string, number>();
    for (const r of rows) {
      const k = String(r[primaryGroup] ?? "Unknown");
      const v = typeof r[secondaryMetric] === "number" ? (r[secondaryMetric] as number) : 0;
      secTotals.set(k, (secTotals.get(k) || 0) + v);
    }
    const secData = Array.from(secTotals.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
    charts.push({
      id: "bar-secondary",
      title: `${secondaryMetric.replace(/_/g, " ")} by ${primaryGroup.replace(/_/g, " ")}`,
      type: "line",
      xKey: "name",
      yKey: "value",
      data: secData,
    });
  }

  const topEntry = barData[0];
  const totalVal = primaryMetric ? sum(primaryMetric) : 0;
  const topShare = totalVal > 0 && topEntry ? ((topEntry.value / totalVal) * 100).toFixed(1) : "0";

  const narrative = topEntry
    ? `Across **${rows.length} rows** in \`${doc.name}\`, **${topEntry.name}** leads **${primaryMetric?.replace(/_/g, " ") || "count"}** at **${formatNumber(topEntry.value)}** (**${topShare}%** of total ${formatNumber(totalVal)}). Average per record is **${formatNumber(primaryMetric ? avg(primaryMetric) : 0)}**.`
    : `Loaded **${rows.length} rows** across **${columns.length} columns**.`;

  return {
    headline: `${primaryMetric ? primaryMetric.replace(/_/g, " ") : "Dataset"} Breakdown by ${primaryGroup.replace(/_/g, " ")}`,
    narrative,
    metrics,
    charts,
    table: rows.slice(0, 20),
    columns,
  };
}

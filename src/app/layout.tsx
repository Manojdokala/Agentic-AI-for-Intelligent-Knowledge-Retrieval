import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cognos — Agentic RAG Studio",
  description:
    "Interactive Agentic RAG workspace with live pipeline tracing, self-critique loops, data analytics, process mapping, and knowledge graphs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#05070d] text-slate-200 selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}

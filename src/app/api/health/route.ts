import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "online",
    runtime: "vercel-serverless",
    providers: {
      groqConfigured: Boolean(process.env.GROQ_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    },
  });
}

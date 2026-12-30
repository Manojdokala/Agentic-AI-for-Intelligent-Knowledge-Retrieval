import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { url } = (await req.json()) as { url?: string };
    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json(
        { error: "Please provide a valid http:// or https:// URL." },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "CognosRAGBot/2.0 (+https://vercel.com)",
      },
    });
    clearTimeout(timer);

    if (!resp.ok) {
      return NextResponse.json(
        { error: `Failed to fetch URL (HTTP ${resp.status})` },
        { status: 502 }
      );
    }

    const html = await resp.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : url;

    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<header[\s\S]*?<\/header>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40000);

    if (text.length < 40) {
      return NextResponse.json(
        { error: "Extracted page text was too short or blocked." },
        { status: 422 }
      );
    }

    return NextResponse.json({ title, text, url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to scrape URL" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { runAudit, NotShopifyError } from "@/lib/pipeline";
import { MissingApiKeyError } from "@/lib/llm/client";

// LLM calls + several fetches; needs the Node runtime and a generous budget.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: { url?: unknown; competitorUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  const competitorUrl =
    typeof body.competitorUrl === "string" && body.competitorUrl.trim()
      ? body.competitorUrl.trim()
      : undefined;

  if (!url) {
    return NextResponse.json(
      { error: "A store URL is required." },
      { status: 400 },
    );
  }

  try {
    const result = await runAudit({ url, competitorUrl });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof MissingApiKeyError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof NotShopifyError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    const message =
      err instanceof Error ? err.message : "Unexpected error running the audit.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getCells, getConfig, getEntries, getGate, storageInfo } from "@/lib/store";

export const dynamic = "force-dynamic";

// ~30 phones poll this. A tiny per-instance cache keeps Redis usage well inside the free tier.
const TTL_MS = 2000;
let cached: { at: number; body: unknown } | null = null;

export async function GET() {
  if (cached && Date.now() - cached.at < TTL_MS)
    return NextResponse.json(cached.body, { headers: { "cache-control": "no-store" } });
  const [config, cells, entries, gate] = await Promise.all([getConfig(), getCells(), getEntries(), getGate()]);
  // Only the question and hint go out; accepted answers stay on the server.
  const question = { text: gate.question, hint: gate.hint, enabled: !!gate.question && gate.answers.length > 0 };
  const body = { config, cells, entries, question, storage: storageInfo };
  cached = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}

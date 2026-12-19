import { NextResponse } from "next/server";
import { getBroadcast, getCells, getConfig, getEntries, getGate, getHazardDraws, storageInfo, gateEnabled, isMultipleChoice } from "@/lib/store";

export const dynamic = "force-dynamic";

// ~30 phones poll this. A tiny per-instance cache keeps Redis usage well inside the free tier.
const TTL_MS = 2000;
let cached: { at: number; body: unknown } | null = null;

export async function GET() {
  if (cached && Date.now() - cached.at < TTL_MS)
    return NextResponse.json(cached.body, { headers: { "cache-control": "no-store" } });
  const [config, cells, entries, gate, broadcast, hazards] = await Promise.all([
    getConfig(), getCells(), getEntries(), getGate(), getBroadcast(), getHazardDraws(),
  ]);
  // Only the question and hint go out; accepted answers stay on the server.
  // (For multiple choice the options go out, but not which one is right.)
  const question = { text: gate.question, hint: gate.hint, enabled: gateEnabled(gate), choices: isMultipleChoice(gate) ? gate.choices! : [] };
  const body = { config, cells, entries, question, broadcast, hazards, storage: storageInfo };
  cached = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}

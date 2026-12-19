import { NextResponse } from "next/server";
import { pickHazard } from "@/lib/hazards";
import { drawHazardOnce, getConfig, getHazardDraws } from "@/lib/store";

export const dynamic = "force-dynamic";

/** A captain draws their team's hazard card for a hole. Drawn server-side and only once, so no re-rolls. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { teamId?: string; holeId?: string } | null;
  if (!body?.teamId || !body.holeId) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const [config, draws] = await Promise.all([getConfig(), getHazardDraws()]);
  if (!config.teams.some((t) => t.id === body.teamId) || !config.holes.some((h) => h.id === body.holeId))
    return NextResponse.json({ error: "Unknown team or hole" }, { status: 404 });
  const key = `${body.teamId}:${body.holeId}`;
  const card = draws[key] ?? (await drawHazardOnce(key, pickHazard(config, draws, body.teamId, Math.random)));
  return NextResponse.json({ ok: true, key, card });
}

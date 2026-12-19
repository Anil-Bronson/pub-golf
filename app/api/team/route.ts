import { NextResponse } from "next/server";
import { checkTeamName } from "@/lib/game";
import { getConfig, setTeamName } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Captains name their own team (honour system, like scoring). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { teamId?: string; name?: string } | null;
  if (!body?.teamId) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const config = await getConfig();
  const r = checkTeamName(config, body.teamId, String(body.name ?? ""));
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
  await setTeamName(body.teamId, r.name);
  return NextResponse.json({ ok: true, config: await getConfig() });
}

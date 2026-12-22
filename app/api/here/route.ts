import { NextResponse } from "next/server";
import { getConfig, setCheckin } from "@/lib/store";

export const dynamic = "force-dynamic";

/** A player says "I'm here" (or takes it back). Honour system, like scoring. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { playerId?: string; here?: boolean } | null;
  if (!body?.playerId) return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!(await getConfig()).players.some((p) => p.id === body.playerId))
    return NextResponse.json({ error: "Unknown player" }, { status: 404 });
  await setCheckin(body.playerId, body.here ? true : null);
  return NextResponse.json({ ok: true, config: await getConfig() });
}

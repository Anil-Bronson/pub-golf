import { NextResponse } from "next/server";
import { BONUSES, Cell, PENALTIES, cellKey, mulliganAllowance, mulligansUsed } from "@/lib/game";
import { getCells, getConfig, getEntries, setCell } from "@/lib/store";

export const dynamic = "force-dynamic";

const clamp = (n: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));

function cleanCounts(raw: unknown, ids: readonly { id: string }[]) {
  const out: Record<string, number> = {};
  const r = (raw ?? {}) as Record<string, unknown>;
  for (const { id } of ids) {
    const v = clamp(r[id], 9);
    if (v) out[id] = v;
  }
  return out;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { playerId, holeId } = body as { playerId: string; holeId: string };
  const config = await getConfig();
  const player = config.players.find((p) => p.id === playerId);
  if (!player || !config.holes.some((h) => h.id === holeId))
    return NextResponse.json({ error: "unknown player or hole" }, { status: 404 });

  const key = cellKey(playerId, holeId);
  if (body.cell === null) {
    await setCell(key, null);
    return NextResponse.json({ ok: true });
  }
  const cell: Cell = {
    sips: clamp(body.cell?.sips, 30),
    pen: cleanCounts(body.cell?.pen, PENALTIES),
    bon: cleanCounts(body.cell?.bon, BONUSES),
    mull: !!body.cell?.mull,
  };
  if (cell.mull) {
    const used = mulligansUsed(config, await getCells(), playerId, holeId);
    const entry = (await getEntries())[playerId];
    if (used >= mulliganAllowance(player, entry))
      return NextResponse.json({ error: "No mulligans left" }, { status: 409 });
  }
  await setCell(key, cell);
  return NextResponse.json({ ok: true, cell });
}

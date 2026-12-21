import { NextResponse } from "next/server";
import { answerMatches } from "@/lib/game";
import { addGuess, gateEnabled, getConfig, getEntries, getGate, isMultipleChoice, setEntry } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { playerId?: string; answer?: string; choice?: number } | null;
  if (!body?.playerId) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const [config, gate, entries] = await Promise.all([getConfig(), getGate(), getEntries()]);
  if (!config.players.some((p) => p.id === body.playerId))
    return NextResponse.json({ error: "Unknown player" }, { status: 404 });

  const prev = entries[body.playerId] ?? { tries: 0, solved: false, bonus: false };
  if (prev.solved) return NextResponse.json({ ok: true, correct: true, entry: prev });
  // No question set yet → let everyone in, no bonus.
  if (!gateEnabled(gate)) {
    const entry = { ...prev, solved: true };
    await setEntry(body.playerId, entry);
    return NextResponse.json({ ok: true, correct: true, entry });
  }
  const correct = isMultipleChoice(gate)
    ? Number.isInteger(body.choice) && body.choice === gate.correct
    : answerMatches(String(body.answer ?? "").slice(0, 200), gate.answers);
  const entry = { tries: prev.tries + 1, solved: correct, bonus: correct && prev.tries === 0 };
  const said = isMultipleChoice(gate)
    ? (Number.isInteger(body.choice) && gate.choices![body.choice as number]) || "(invalid pick)"
    : String(body.answer ?? "").trim().slice(0, 100);
  await Promise.all([
    setEntry(body.playerId, entry),
    addGuess({ p: body.playerId, a: said, ok: correct, t: Date.now(), q: gate.question }),
  ]);
  return NextResponse.json({ ok: true, correct, entry, hint: !correct && entry.tries >= 2 ? gate.hint : undefined });
}

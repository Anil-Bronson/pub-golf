import { BONUSES, Cells, Config, Hole, PENALTIES, cellKey, holeScore, isPlayed, playerTotals, teamStandings } from "./game";

export type FeedEvent = { key: string; t: number; emoji: string; text: string };

const first = (n: string) => n.split(" ")[0];

/** Notable moments (penalties, aces, mulligans, big bonuses), newest first. Built from scores, no extra input. */
export function feedEvents(config: Config, cells: Cells, limit = 15): FeedEvent[] {
  const out: FeedEvent[] = [];
  for (const p of config.players) {
    for (const h of config.holes) {
      const c = cells[cellKey(p.id, h.id)];
      if (!c || !isPlayed(c)) continue;
      const t = c.t ?? 0;
      const where = h.name.split(" — ")[0];
      for (const x of PENALTIES) {
        const n = c.pen[x.id] ?? 0;
        if (n) out.push({ key: `${p.id}:${h.id}:${x.id}`, t, emoji: x.emoji, text: `${first(p.name)} — ${x.label.toLowerCase()}${n > 1 ? ` ×${n}` : ""} at ${where}` });
      }
      if (c.mull) out.push({ key: `${p.id}:${h.id}:mull`, t, emoji: "🎂", text: `${first(p.name)} burned a mulligan at ${where}` });
      if (!c.mull && c.sips === 1 && h.par > 1)
        out.push({ key: `${p.id}:${h.id}:ace`, t, emoji: "🎯", text: `${first(p.name)} aced ${where} in ONE sip` });
      if (c.bon.bday) out.push({ key: `${p.id}:${h.id}:bday`, t, emoji: "🎂", text: `${first(p.name)} bought Anil a drink` });
      if (!c.mull && c.sips >= h.par * 2 && c.sips >= 6)
        out.push({ key: `${p.id}:${h.id}:slow`, t, emoji: "🐢", text: `${first(p.name)} took ${c.sips} sips at ${where}` });
    }
  }
  return out.sort((a, b) => b.t - a.t).slice(0, limit);
}

/** "A & B & C & 5 more": keeps big ties readable on a phone. */
export function winnerText(names: string[], max = 3): string {
  if (names.length <= max) return names.join(" & ");
  return `${names.slice(0, max).join(", ")} & ${names.length - max} more`;
}

export type Award = { id: string; emoji: string; title: string; blurb: string; winners: string[]; value: string };

/** Who leads a per-player stat (ties share it). Returns [] if nobody scored above zero. */
function leaders(values: { name: string; v: number }[], dir: "max" | "min" = "max") {
  const valid = values.filter((x) => Number.isFinite(x.v) && (dir === "min" || x.v > 0));
  if (!valid.length) return { names: [] as string[], v: 0 };
  const best = dir === "max" ? Math.max(...valid.map((x) => x.v)) : Math.min(...valid.map((x) => x.v));
  return { names: valid.filter((x) => x.v === best).map((x) => x.name), v: best };
}

export function computeAwards(config: Config, cells: Cells): Award[] {
  const totals = playerTotals(config, cells).filter((t) => t.thru > 0);
  const per = (fn: (c: NonNullable<Cells[string]>, h: Hole) => number) =>
    totals.map((t) => ({
      name: t.player.name,
      v: config.holes.reduce((s, h) => {
        const c = cells[cellKey(t.player.id, h.id)];
        return s + (c && isPlayed(c) ? fn(c, h) : 0);
      }, 0),
    }));
  const awards: Award[] = [];
  const add = (id: string, emoji: string, title: string, blurb: string, l: { names: string[]; v: number }, fmt: (v: number) => string) => {
    if (l.names.length) awards.push({ id, emoji, title, blurb, winners: l.names, value: fmt(l.v) });
  };

  const halfway = Math.ceil(config.holes.length / 2);
  const eligible = totals.filter((t) => t.thru >= halfway);
  add("low", "🥇", "Low Round", "Best individual score vs par", leaders(eligible.map((t) => ({ name: t.player.name, v: t.toPar })), "min"), (v) => (v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`));
  add("sharp", "🎯", "Sharpshooter", "Most holes under par", leaders(per((c, h) => (holeScore(c, h) < h.par ? 1 : 0))), (v) => `${v} holes`);
  add("spill", "💦", "Butterfingers", "Most spills", leaders(per((c) => c.pen.spill ?? 0)), (v) => `${v} spills`);
  add("hazard", "⚠️", "Hazard Magnet", "Most hazard penalties", leaders(per((c) => c.pen.hazard ?? 0)), (v) => `${v} hazards`);
  add("pee", "🚽", "Tiny Bladder", "Most bathroom breaks", leaders(per((c) => c.pen.pee ?? 0)), (v) => `${v} trips`);
  // Everyone gets one mulligan, so using one isn't award-worthy.
  const mull = leaders(per((c) => (c.mull ? 1 : 0)));
  add("mull", "🎂", "Mulligan Merchant", "Most mulligans used", mull.v >= 2 ? mull : { names: [], v: 0 }, (v) => `${v} used`);
  add("bonus", "🌟", "Bonus Hunter", "Most bonuses claimed", leaders(per((c) => BONUSES.reduce((s, b) => s + (c.bon[b.id] ?? 0), 0))), (v) => `${v} bonuses`);
  add("slow", "🐢", "Slowest Sipper", "Most sips on a single hole", leaders(totals.map((t) => ({ name: t.player.name, v: Math.max(0, ...config.holes.map((h) => cells[cellKey(t.player.id, h.id)]?.sips ?? 0)) }))), (v) => `${v} sips`);
  add("collapse", "📉", "Biggest Collapse", "Worst single hole vs par", leaders(totals.map((t) => ({ name: t.player.name, v: Math.max(0, ...config.holes.map((h) => { const c = cells[cellKey(t.player.id, h.id)]; return c && isPlayed(c) ? holeScore(c, h) - h.par : 0; })) }))), (v) => `+${v} on one hole`);
  add("chaos", "🌪️", "Agent of Chaos", "Most penalty strokes overall", leaders(per((c) => PENALTIES.reduce((s, x) => s + (c.pen[x.id] ?? 0) * x.v, 0))), (v) => `+${v} strokes`);
  return awards;
}

/** Top teams for the podium (only teams that have played). */
export const podium = (config: Config, cells: Cells) => teamStandings(config, cells).filter((s) => s.playing > 0).slice(0, 3);

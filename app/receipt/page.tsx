"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { computeAwards } from "@/lib/awards";
import { BONUSES, PENALTIES, cellKey, fmtToPar, holeTotals, playerTotals, rankOf } from "@/lib/game";
import Icon from "@/components/Icon";
import { shortName } from "@/components/Scorecard";
import { useGame } from "@/components/useGame";

/** A till receipt of someone's night, sized to fit one phone screenshot. */
export default function Receipt() {
  const { state } = useGame();
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => setMe(localStorage.getItem("pg-me")), []);
  if (!state) return <p className="muted">Loading…</p>;
  const { config, cells } = state;
  const totals = playerTotals(config, cells);
  const t = totals.find((x) => x.player.id === me);
  if (!t?.started)
    return (
      <>
        <div className="empty"><h3>Nothing on your tab yet</h3><p className="flush">Come back once you&apos;ve been scored.</p></div>
        <Link href="/" className="btn ghost full mt"><Icon name="back" size={20} /> Back</Link>
      </>
    );

  const mine = config.holes.map((h) => cells[cellKey(t.player.id, h.id)]);
  const count = (kind: "pen" | "bon", id: string) => mine.reduce((s, c) => s + (c?.[kind][id] ?? 0), 0);
  const pens = PENALTIES.map((x) => ({ ...x, n: count("pen", x.id) })).filter((x) => x.n);
  const bons = BONUSES.map((x) => ({ ...x, n: count("bon", x.id) })).filter((x) => x.n);
  const team = config.teams.find((x) => x.id === t.player.teamId);
  const rank = rankOf(totals, t.player.id)!;
  const awards = computeAwards(config, cells).filter((a) => a.winners.includes(t.player.name)).slice(0, 3);
  const has = (id: string) => pens.some((x) => x.id === id);
  const verdict = has("puke")
    ? "No refunds. Not even for that."
    : rank.rank === 1
      ? "Winner. Worst liver, best score."
      : has("fall")
        ? "Gravity undefeated."
        : t.toPar < 0
          ? "Suspiciously good at this."
          : has("dnf")
            ? "Left some on the table. Literally."
            : t.toPar <= 5
              ? "A respectable mess."
              : "Came for the vibes, not the golf.";

  return (
    <>
      <div className="receipt">
        <div className="rc">
          <div className="title">Anil&apos;s Birthday Pub Golf</div>
          <div>Lower Lonsdale · Sun Dec 27, 2026</div>
        </div>
        <hr />
        <div className="rl"><b>{t.player.name}</b><span>{team?.name}</span></div>
        <hr />
        {config.holes.map((h, i) => {
          const r = holeTotals(mine[i], h);
          return (
            <div key={h.id} className="rl">
              <span className="rn">{i + 1} {shortName(h.name)}</span>
              <span>{mine[i]?.mull ? "MULLIGAN " : ""}{r.played || r.strokes ? `${r.strokes} (${fmtToPar(r.strokes - r.par)})` : "—"}</span>
            </div>
          );
        })}
        {(pens.length > 0 || bons.length > 0) && <hr />}
        {[...pens.map((x) => ({ ...x, s: "+" })), ...bons.map((x) => ({ ...x, s: "−" }))].map((x) => (
          <div key={x.id} className="rl"><span className="rn">{x.label}{x.n > 1 ? ` ×${x.n}` : ""}</span><span>{x.s}{x.n * x.v}</span></div>
        ))}
        <hr />
        <div className="rl rt"><span>TOTAL {t.strokes}</span><span>{fmtToPar(t.toPar)}</span></div>
        <div className="rl"><span>Finished</span><b>#{rank.rank} of {rank.of}</b></div>
        {awards.map((a) => <div key={a.id} className="rl"><span className="rn">{a.title}</span><b>WINNER</b></div>)}
        <hr />
        <div className="rc"><b>{verdict}</b><div>Thank you for drinking with Anil 🎂</div></div>
      </div>
      <p className="row muted" style={{ justifyContent: "center" }}><Icon name="camera" size={20} /> Screenshot it</p>
      <Link href="/" className="btn ghost full"><Icon name="back" size={20} /> Back</Link>
    </>
  );
}

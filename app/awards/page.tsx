"use client";
import Link from "next/link";
import { useState } from "react";
import { computeAwards, podium, winnerText } from "@/lib/awards";
import { fmtToPar } from "@/lib/game";
import Confetti from "@/components/Confetti";
import { useGame } from "@/components/useGame";

/** End-of-night ceremony: podium, then awards revealed one tap at a time. */
export default function Awards() {
  const { state } = useGame();
  const [shown, setShown] = useState(0); // 0 = nothing revealed; 1 = podium; 2+ = awards
  const [boom, setBoom] = useState(0);
  if (!state) return <p className="muted">Loading…</p>;
  const { config, cells } = state;
  const top = podium(config, cells);
  const awards = computeAwards(config, cells);
  const total = 1 + awards.length;
  const next = () => {
    setShown((n) => Math.min(total, n + 1));
    setBoom((b) => b + 1);
  };
  const order = [top[1], top[0], top[2]]; // 2nd, 1st, 3rd
  const heights = [110, 150, 80];
  const medals = ["🥈", "🥇", "🥉"];

  return (
    <>
      <Confetti fire={boom} />
      <h1>🏅 Awards</h1>
      <p className="sub">Live from the 19th hole. Scores so far, so it updates until the last sip.</p>

      {!top.length ? (
        <div className="card muted">No scores yet. Come back after a few holes.</div>
      ) : shown === 0 ? (
        <button className="btn big gold" onClick={next}>🥁 Reveal the podium</button>
      ) : (
        <div className="card pop" style={{ paddingTop: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", alignItems: "end", gap: 8 }}>
            {order.map((s, i) =>
              s ? (
                <div key={s.team.id} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 34 }}>{medals[i]}</div>
                  <div style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2, minHeight: 36 }}>{s.team.name}</div>
                  <div className="muted small">{fmtToPar(s.avgToPar)}</div>
                  <div style={{ height: heights[i], marginTop: 6, borderRadius: "12px 12px 0 0", background: i === 1 ? "var(--gold)" : "var(--card2)", display: "grid", placeItems: "center", fontSize: 30, fontWeight: 900, color: i === 1 ? "#3b2500" : "var(--dim)" }}>
                    {i === 1 ? 1 : i === 0 ? 2 : 3}
                  </div>
                </div>
              ) : <div key={i} />,
            )}
          </div>
        </div>
      )}

      {awards.slice(0, Math.max(0, shown - 1)).map((a) => (
        <div key={a.id} className="card pop row" style={{ alignItems: "flex-start" }}>
          <span style={{ fontSize: 34 }}>{a.emoji}</span>
          <div className="grow">
            <div style={{ fontWeight: 850, fontSize: 18 }}>{a.title}</div>
            <div className="small muted">{a.blurb}</div>
            <div style={{ marginTop: 4, fontWeight: 700 }}>{winnerText(a.winners)} <span className="muted">· {a.value}</span></div>
          </div>
        </div>
      ))}

      {shown > 0 && shown < total && (
        <button className="btn big primary" style={{ marginTop: 12 }} onClick={next}>
          Next award ({shown}/{awards.length}) →
        </button>
      )}
      {shown > 0 && shown < total && (
        <button className="btn ghost" style={{ marginTop: 8, width: "100%" }} onClick={() => { setShown(total); setBoom((b) => b + 1); }}>Show all</button>
      )}
      {shown >= total && top.length > 0 && <p className="muted" style={{ textAlign: "center" }}>🎂 Happy birthday Anil! Get home safe. 🚕</p>}
      <Link href="/receipt" className="btn big" style={{ marginTop: 12 }}>🧾 Get your receipt</Link>
      <Link href="/board" className="btn ghost" style={{ marginTop: 12, width: "100%" }}>← Leaderboard</Link>
    </>
  );
}

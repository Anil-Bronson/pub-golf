"use client";
import Link from "next/link";
import { useState } from "react";
import { computeAwards, podium, winnerText } from "@/lib/awards";
import { Pennant } from "@/components/Brand";
import Confetti from "@/components/Confetti";
import Icon from "@/components/Icon";
import { Plate } from "@/components/Scorecard";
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
  const heights = [136, 184, 118];

  return (
    <>
      <Confetti fire={boom} />
      <h1>The prizegiving</h1>
      <p className="sub">Live from the 19th hole. Counts every score until the last sip.</p>

      {!top.length ? (
        <div className="empty"><h3>No scores yet</h3><p className="flush">Come back after a few holes.</p></div>
      ) : shown === 0 ? (
        <button className="ticket" onClick={next}><Icon name="trophy" size={40} /><span><b>Reveal the podium</b><span>Get everyone&apos;s attention first</span></span></button>
      ) : (
        <div className="podium pop">
          {order.map((s, i) =>
            s ? (
              <div key={s.team.id} className={i === 1 ? "won" : ""}>
                <Pennant teamId={s.team.id} size={i === 1 ? 52 : 36} />
                <div className="tn">{s.team.name}</div>
                <div className="block" style={{ height: heights[i] }}>
                  {i === 1 ? 1 : i === 0 ? 2 : 3}
                  <Plate toPar={s.avgToPar} />
                </div>
              </div>
            ) : <div key={i} />,
          )}
        </div>
      )}

      {shown > 1 && (
        <div className="ledger mt-l">
          {awards.slice(0, shown - 1).map((a) => (
            <div key={a.id} className="award pop">
              <Icon name={a.id} size={34} />
              <div>
                <h3>{a.title}</h3>
                <div className="muted small">{a.blurb}</div>
                <div style={{ marginTop: 4 }}><b>{winnerText(a.winners)}</b> <span className="muted">{a.value}</span></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {shown > 0 && shown < total && (
        <>
          <button className="btn big primary mt" onClick={next}>Next award ({shown} of {awards.length})</button>
          <button className="btn ghost full mt" onClick={() => { setShown(total); setBoom((b) => b + 1); }}>Show all</button>
        </>
      )}
      {shown >= total && top.length > 0 && <p className="center mt-l">Happy birthday Anil! Get home safe. 🎂</p>}
      <Link href="/receipt" className="btn big mt"><Icon name="receipt" /> Get your receipt</Link>
      <Link href="/board" className="btn ghost full mt"><Icon name="back" size={20} /> Leaderboard</Link>
    </>
  );
}

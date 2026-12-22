"use client";
import Link from "next/link";
import { fmtToPar, mulliganAllowance, mulligansUsed, playerTotals, rankOf } from "@/lib/game";
import CheckIn from "./CheckIn";
import type { State } from "./useGame";

const short = (n = "") => n.split(" — ")[0];
const nth = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");

/** Everything a non-captain needs, nothing to tap: their score, what to drink, the hazard, what's next. */
export default function MyNight({ state, me }: { state: State; me: string | null }) {
  const { config, cells } = state;
  const p = config.players.find((x) => x.id === me);
  if (!p) return null;
  const team = config.teams.find((t) => t.id === p.teamId);
  const cap = config.players.find((x) => x.id === team?.captainId)?.name.split(" ")[0];
  const totals = playerTotals(config, cells);
  const mine = totals.find((t) => t.player.id === p.id)!;
  const rank = rankOf(totals, p.id);
  const mulls = Math.max(0, mulliganAllowance(p, state.entries[p.id]) - mulligansUsed(config, cells, p.id));
  const now = config.holes.findIndex((h) => h.id === state.broadcast.nowHoleId);
  const hole = config.holes[now];
  const next = config.holes[now + 1];
  const hazard = config.hazardMode === "deck" ? hole && team && state.hazards[`${team.id}:${hole.id}`] : hole?.hazard;

  return (
    <>
      <h1>🌙 {p.name.split(" ")[0]}&apos;s night</h1>
      <p className="sub">{team ? <>{team.name} · captain {cap}</> : "No team yet"}</p>

      {!team && (
        <div className="stack" style={{ marginBottom: 12 }}>
          <CheckIn me={me} />
          {p.here && config.phase === "play" && <div className="banner">Teams are already set. Find Anil and he&apos;ll put you on one.</div>}
        </div>
      )}

      {team && (
        <div className="card statrow">
          <div><b className={mine.toPar < 0 ? "under" : mine.toPar > 0 ? "over" : ""}>{mine.started ? fmtToPar(mine.toPar) : "–"}</b><span>{mine.started ? `${mine.strokes} strokes` : "no score yet"}</span></div>
          <div><b>{rank ? nth(rank.rank) : "–"}</b><span>{rank ? `of ${rank.of}` : "place"}</span></div>
          <div><b>{mulls}</b><span>mulligan{mulls === 1 ? "" : "s"} left</span></div>
        </div>
      )}

      {hole && (
        <div className="holecard" style={{ marginTop: 10 }}>
          <div className="spread">
            <span className="small muted">NOW · HOLE {now + 1} of {config.holes.length}</span>
            <span className="pill par">PAR {hole.par}</span>
          </div>
          <div className="name">{short(hole.name)}</div>
          <div style={{ marginTop: 6, fontSize: 20, fontWeight: 750 }}>{p.na ? `🧃 ${hole.na}` : `🍺 ${hole.drink}`}</div>
          {hazard ? <div className="hazard">⚠️ {hazard}</div> : config.hazardMode === "deck" && team && <div className="hazard">🃏 {cap} hasn&apos;t drawn your hazard yet</div>}
          {team && <div className="small muted" style={{ marginTop: 10 }}>Finish in {hole.par} sips or less, then tell <b>{cap}</b> your number.</div>}
        </div>
      )}

      {next && (
        <Link href="/course" className="card spread" style={{ marginTop: 10, textDecoration: "none", color: "inherit" }}>
          <span><span className="small muted">{now < 0 ? "First up" : "Next up"}</span><br /><b>{short(next.name)}</b></span>
          <span className="small" style={{ color: "var(--green)", fontWeight: 700 }}>Map ›</span>
        </Link>
      )}
      {hole && !next && mine.started && <Link href="/receipt" className="btn big gold" style={{ marginTop: 10 }}>🧾 Get your receipt</Link>}
    </>
  );
}

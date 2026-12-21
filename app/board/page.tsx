"use client";
import { useState } from "react";
import Link from "next/link";
import { fmtToPar, playerTotals, teamStandings } from "@/lib/game";
import { feedEvents } from "@/lib/awards";
import { useGame } from "@/components/useGame";

const cls = (n: number) => (n < 0 ? "under" : n > 0 ? "over" : "");
const medal = (i: number) => ["🥇", "🥈", "🥉"][i] ?? String(i + 1);

export default function Board() {
  const { state } = useGame();
  const [tab, setTab] = useState<"teams" | "players" | "feed">("teams");
  const [open, setOpen] = useState<string | null>(null);
  if (!state) return <p className="muted">Loading…</p>;
  const { config, cells } = state;
  const teams = teamStandings(config, cells);
  const players = playerTotals(config, cells)
    .filter((p) => p.started)
    .sort((a, b) => a.toPar - b.toPar || b.thru - a.thru);
  const feed = feedEvents(config, cells, 25);
  const teamName = (id: string | null) => config.teams.find((t) => t.id === id)?.name ?? "";

  return (
    <>
      <h1>🏆 Leaderboard</h1>
      <p className="sub">Live · updates every few seconds · lowest score wins</p>
      <Link href="/awards" className="btn gold" style={{ width: "100%", marginBottom: 12 }}>🏅 Awards &amp; podium</Link>
      <div className="seg" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
        <button className={tab === "teams" ? "on" : ""} onClick={() => setTab("teams")}>Teams</button>
        <button className={tab === "players" ? "on" : ""} onClick={() => setTab("players")}>Players</button>
        <button className={tab === "feed" ? "on" : ""} onClick={() => setTab("feed")}>🔥 Shame</button>
      </div>

      {tab === "teams" && (
        <>
          {!teams.length && <div className="card muted">No teams yet.</div>}
          {teams.map((s, i) => {
            const cap = config.players.find((p) => p.id === s.team.captainId);
            const isOpen = open === s.team.id;
            return (
              <div key={s.team.id} className="card" onClick={() => setOpen(isOpen ? null : s.team.id)}>
                <div className="lb">
                  <div className="rank">{s.playing ? medal(i) : "–"}</div>
                  <div className="grow">
                    <div style={{ fontWeight: 800, fontSize: 18 }}>{s.team.name}</div>
                    <div className="small muted">Capt. {cap?.name.split(" ")[0]} · {s.members.length} players · avg {s.avgStrokes.toFixed(1)}</div>
                  </div>
                  <div className={`score ${cls(s.avgToPar)}`}>{s.playing ? fmtToPar(s.avgToPar) : "—"}</div>
                </div>
                {isOpen && (
                  <div style={{ marginTop: 10, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                    {[...s.members].sort((a, b) => a.toPar - b.toPar).map((m) => (
                      <div key={m.player.id} className="spread member">
                        <span>{m.player.name} {m.player.birthday && "🎂"}</span>
                        <span className="muted">{m.started ? `${m.strokes} (${fmtToPar(m.toPar)}) · thru ${m.thru}` : "not started"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <p className="small muted">Team score = average strokes vs par per player, so team size doesn&apos;t matter. Tap a team to see everyone.</p>
        </>
      )}

      {tab === "feed" && (
        <>
          {!feed.length && <div className="card muted">Nothing shameful yet. Give it an hour.</div>}
          {feed.map((e) => (
            <div key={e.key} className="card row">
              <span style={{ fontSize: 26 }}>{e.emoji}</span>
              <span className="grow">{e.text}</span>
            </div>
          ))}
        </>
      )}

      {tab === "players" && (
        <>
          {!players.length && <div className="card muted">Nobody has teed off yet.</div>}
          {players.map((p, i) => (
            <div key={p.player.id} className="card">
              <div className="lb">
                <div className="rank">{medal(i)}</div>
                <div className="grow">
                  <div style={{ fontWeight: 750, fontSize: 18 }}>{p.player.name} {p.player.birthday && "🎂"}</div>
                  <div className="small muted">{teamName(p.player.teamId)} · {p.strokes} strokes · thru {p.thru}</div>
                </div>
                <div className={`score ${cls(p.toPar)}`}>{fmtToPar(p.toPar)}</div>
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}

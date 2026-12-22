"use client";
import Link from "next/link";
import { useState } from "react";
import { feedEvents } from "@/lib/awards";
import { fmtToPar, playerTotals, teamStandings } from "@/lib/game";
import { Logo, Pennant } from "@/components/Brand";
import Icon from "@/components/Icon";
import { Plate, RoundCard } from "@/components/Scorecard";
import { useGame } from "@/components/useGame";

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
  const teamName = (id: string | null) => config.teams.find((t) => t.id === id)?.name ?? "No team";
  const best = teams[0]?.playing ? teams[0].avgToPar : 0;
  const gap = (n: number) => (Math.round((n - best) * 10) / 10 > 0 ? `${(n - best).toFixed(1)} behind` : "Leading");
  const flip = (id: string) => setOpen(open === id ? null : id);

  return (
    <>
      <h1>Leaderboard</h1>
      <p className="sub">Lowest score wins. Updates live.</p>

      <div className="seg" role="tablist">
        {([["teams", "Teams"], ["players", "Players"], ["feed", "Shame"]] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "teams" && !teams.length && (
        <Empty title="The board is bare" text="Captains get drawn at the opener. Once teams are in, this is where it gets ugly.">
          <Link href="/teams" className="btn primary">Go to teams</Link>
        </Empty>
      )}
      {tab === "teams" && teams.length > 0 && (
        <>
          <div className="board">
            {teams.map((s, i) => {
              const cap = config.players.find((p) => p.id === s.team.captainId);
              const isOpen = open === s.team.id;
              return (
                <div key={s.team.id} className={`lb-row ${i === 0 && s.playing ? "first" : ""}`}>
                  <button className="lb" aria-expanded={isOpen} onClick={() => flip(s.team.id)}>
                    <span className="rank">{s.playing ? i + 1 : "–"}</span>
                    <span className="row">
                      <Pennant teamId={s.team.id} />
                      <span>
                        <span className="who serif">{s.team.name}</span>
                        <span className="det">{s.playing ? gap(s.avgToPar) : "Not started"}</span>
                      </span>
                    </span>
                    <Plate toPar={s.playing ? s.avgToPar : null} big={i === 0 && !!s.playing} />
                  </button>
                  {isOpen && (
                    <div className="lb-open">
                      {[...s.members].sort((a, b) => Number(b.started) - Number(a.started) || a.toPar - b.toPar).map((m) => (
                        <div key={m.player.id} className="spread">
                          <span>{m.player.name}{m.player.id === cap?.id && <span className="muted"> (captain)</span>}</span>
                          <span className="nowrap">{m.started ? <><b>{fmtToPar(m.toPar)}</b> <span className="muted">thru {m.thru}</span></> : <span className="muted">Not started</span>}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="small muted">Scores are the average per player against par, so team size doesn&apos;t matter. Tap a team to see everyone.</p>
        </>
      )}

      {tab === "players" && !players.length && <Empty title="Nobody has teed off" text="Scores show up here as soon as a captain enters the first sip." />}
      {tab === "players" && players.length > 0 && (
        <div className="board">
          {players.map((p) => {
            const rank = 1 + players.filter((x) => x.toPar < p.toPar).length;
            return (
              <div key={p.player.id} className={`lb-row ${rank === 1 ? "first" : ""}`}>
                <button className="lb" aria-expanded={open === p.player.id} onClick={() => flip(p.player.id)}>
                  <span className="rank">{rank}</span>
                  <span>
                    <span className="who">{p.player.name}</span>
                    <span className="det">{teamName(p.player.teamId)}, thru {p.thru}</span>
                  </span>
                  <Plate toPar={p.toPar} />
                </button>
                {open === p.player.id && <div className="lb-open"><RoundCard config={config} cells={cells} playerId={p.player.id} /></div>}
              </div>
            );
          })}
        </div>
      )}

      {tab === "feed" && !feed.length && <Empty title="Nothing shameful yet" text="Give it an hour." />}
      {tab === "feed" && feed.length > 0 && (
        <div className="ledger">
          {feed.map((e) => (
            <div key={e.key} className="row">
              <Icon name={e.key.split(":")[2]} size={26} className={["ace", "bday"].includes(e.key.split(":")[2]) ? "under" : "over"} />
              <span className="grow">{e.text}</span>
              {e.t > 0 && <span className="small muted nowrap">{clock(e.t)}</span>}
            </div>
          ))}
        </div>
      )}

      {teams.some((t) => t.playing) && (
        <Link href="/awards" className="ticket plain mt-l">
          <Icon name="trophy" size={36} />
          <span className="grow"><b>Awards and podium</b><span>For the last bar. No peeking.</span></span>
          <Icon name="chevron" />
        </Link>
      )}
    </>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <Logo size={84} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

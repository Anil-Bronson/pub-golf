"use client";
import Link from "next/link";
import { fmtToPar, mulliganAllowance, mulligansUsed, playerTotals, rankOf } from "@/lib/game";
import { Pennant } from "./Brand";
import CheckIn from "./CheckIn";
import Icon from "./Icon";
import { HoleCard, RoundCard, shortName, toneOf } from "./Scorecard";
import type { State } from "./useGame";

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
  const deck = config.hazardMode === "deck";
  const hazard = deck ? hole && team && (state.hazards[`${team.id}:${hole.id}`] ?? `${cap} hasn't drawn your hazard yet`) : hole?.hazard;

  return (
    <>
      <div className="teamline" style={{ marginBottom: 16 }}>
        {team && <Pennant teamId={team.id} size={44} />}
        <div>
          <h1>{p.name.split(" ")[0]}&apos;s night</h1>
          <div className="muted">{team ? <>{team.name}, captain {cap}</> : "No team yet"}</div>
        </div>
      </div>

      {!team && (
        <div className="stack" style={{ marginBottom: 14 }}>
          <CheckIn me={me} />
          {p.here && config.phase === "play" && <div className="banner">Teams are already set. Find Anil and he&apos;ll put you on one.</div>}
        </div>
      )}

      {team && (
        <div className="stats">
          <div><b className={toneOf(mine.toPar)}>{mine.started ? fmtToPar(mine.toPar) : "–"}</b><span>{mine.started ? `${mine.strokes} strokes` : "no score yet"}</span></div>
          <div><b>{rank ? nth(rank.rank) : "–"}</b><span>{rank ? `of ${rank.of}` : "place"}</span></div>
          <div><b>{mulls}</b><span>mulligan{mulls === 1 ? "" : "s"} left</span></div>
        </div>
      )}

      {hole && (
        <HoleCard n={now + 1} hole={hole} status="now" only={p.na ? "na" : "drink"} hazard={hazard}>
          {team && <>Finish in {hole.par} {hole.par === 1 ? "sip" : "sips or less"}, then tell <b>{cap}</b> your number.</>}
        </HoleCard>
      )}

      {next && (
        <Link href="/course" className="btn between full mt">
          <span><span className="lbl">{now < 0 ? "First up" : "Next up"}</span><br />{shortName(next.name)}</span>
          <Icon name="map" />
        </Link>
      )}

      {mine.started && (
        <>
          <h2>Your card</h2>
          <RoundCard config={config} cells={cells} playerId={p.id} />
        </>
      )}
      {hole && !next && mine.started && (
        <Link href="/receipt" className="ticket mt"><Icon name="receipt" size={30} /><span><b>Get your receipt</b><span>The damage, itemised</span></span></Link>
      )}
    </>
  );
}

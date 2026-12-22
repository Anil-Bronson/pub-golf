import type { ReactNode } from "react";
import { Cells, Config, Hole, cellKey, fmtToPar, holeTotals } from "@/lib/game";
import Icon from "./Icon";

export const shortName = (n = "") => n.split(" — ")[0];
export const toneOf = (n: number) => (n < 0 ? "under" : n > 0 ? "over" : "");

/** Golf notation: circle = under par, box = over, doubled at two or more. */
export function Mark({ score, par }: { score: number; par: number }) {
  const d = score - par;
  return <span className={`mark ${toneOf(d)} ${Math.abs(d) > 1 ? "twice" : ""}`}>{score}</span>;
}

/** A number plate from a clubhouse scoreboard. */
export function Plate({ toPar, big }: { toPar: number | null; big?: boolean }) {
  return <span className={`plate ${big ? "big" : ""} ${toPar === null ? "empty" : toneOf(toPar)}`}>{toPar === null ? "–" : fmtToPar(toPar)}</span>;
}

/** One hole as a printed scorecard entry: number, bar, par, what to drink, house rule. */
export function HoleCard({ n, hole, status, only, hazard, children }: {
  n: number;
  hole: Hole;
  status?: "now" | "next";
  only?: "drink" | "na"; // show just the drink that applies to this person
  hazard?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={`holecard ${status ?? ""}`}>
      <div className="hc-top">
        <div className="hc-num"><span className="lbl">Hole</span><b>{n}</b></div>
        <div className="hc-name">
          <h3>{shortName(hole.name)}</h3>
          <span className="hc-meta">
            {status && <em>{status === "now" ? "We're here" : "Up next"}</em>}
            {hole.time && <span>{hole.time}</span>}
          </span>
        </div>
        <div className="hc-num"><span className="lbl">Par</span><b>{hole.par}</b></div>
      </div>
      <dl className="hc-rows">
        {only !== "na" && <div><dt><Icon name="pint" /></dt><dd><b>{hole.drink}</b></dd></div>}
        {only !== "drink" && <div><dt><Icon name="soda" /></dt><dd>{only ? <b>{hole.na}</b> : <>{hole.na} <span className="lbl">No alcohol</span></>}</dd></div>}
        {hazard && <div className="hc-hazard"><dt><Icon name="hazard" /></dt><dd>{hazard}</dd></div>}
      </dl>
      {children && <div className="hc-foot">{children}</div>}
    </section>
  );
}

/** A player's whole round on one strip of card. */
export function RoundCard({ config, cells, playerId }: { config: Config; cells: Cells; playerId: string }) {
  return (
    <div className="round">
      <table>
        <tbody>
          <tr><th scope="row">Hole</th>{config.holes.map((h, i) => <td key={h.id}>{i + 1}</td>)}</tr>
          <tr><th scope="row">Par</th>{config.holes.map((h) => <td key={h.id}>{h.par}</td>)}</tr>
          <tr className="mine">
            <th scope="row">Score</th>
            {config.holes.map((h) => {
              const t = holeTotals(cells[cellKey(playerId, h.id)], h);
              return <td key={h.id}>{t.played ? <Mark score={t.strokes} par={h.par} /> : t.strokes ? fmtToPar(t.strokes) : ""}</td>;
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

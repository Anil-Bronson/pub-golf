"use client";
import { useCallback, useEffect, useState } from "react";
import type { Config } from "@/lib/game";
import Icon from "./Icon";
import { hostCall } from "./useGame";

type Guess = { p: string; a: string; ok: boolean; t: number; q: string };

/** Host-only: what everyone picked for the entry question, with a tally of first picks. */
export default function GuessBoard({ config, question, choices }: { config: Config; question: string; choices: string[] }) {
  const [guesses, setGuesses] = useState<Guess[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = (await hostCall("getGuesses")) as unknown as { guesses: Guess[] };
      setGuesses(r.guesses);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [load]);

  if (err) return <div className="banner err">{err}</div>;
  if (!guesses) return <p className="muted">Loading…</p>;

  const current = guesses.filter((g) => g.q === question);
  const older = guesses.length - current.length;
  const name = (id: string) => config.players.find((p) => p.id === id)?.name ?? id;

  // Each person's guesses in order, most recently active first.
  const byPlayer = new Map<string, Guess[]>();
  for (const g of current) byPlayer.set(g.p, [...(byPlayer.get(g.p) ?? []), g]);
  const people = [...byPlayer.entries()].sort((a, b) => b[1][b[1].length - 1].t - a[1][a[1].length - 1].t);

  // Tally of first picks: what people actually believed before the roast kicked in.
  const options = choices.length ? choices : [...new Set(people.map(([, gs]) => gs[0].a))];
  const first = (opt: string) => people.filter(([, gs]) => gs[0].a === opt).length;
  const max = Math.max(1, ...options.map(first));
  const waiting = config.players.filter((p) => !byPlayer.has(p.id)).map((p) => p.name.split(" ")[0]);

  return (
    <div className="card">
      {people.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>Nobody has answered yet.</p>
      ) : (
        <>
          <div className="small muted">First picks, {people.length} answered</div>
          {options.map((opt, i) => {
            const n = first(opt);
            const right = current.some((g) => g.a === opt && g.ok);
            return (
              <div key={opt} style={{ marginTop: 8 }}>
                <div className="spread small">
                  <span>
                    {choices.length ? <b>{String.fromCharCode(65 + i)}. </b> : null}
                    {opt} {right && <b className="under">Right answer</b>}
                  </span>
                  <b>{n}</b>
                </div>
                <div className="tally"><div style={{ width: `${(n / max) * 100}%` }} className={right ? "ok" : ""} /></div>
              </div>
            );
          })}

          <div className="small muted" style={{ marginTop: 16 }}>Everyone&apos;s picks, in order</div>
          {people.map(([pid, gs]) => (
            <div key={pid} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <div className="spread">
                <b>{name(pid)}</b>
                <span className="small muted">{gs[0].ok ? "First try" : `${gs.length} ${gs.length === 1 ? "try" : "tries"}`}</span>
              </div>
              <div className="small" style={{ marginTop: 2 }}>
                {gs.map((g, i) => (
                  <span key={i}>
                    {i > 0 && <span className="muted">, then </span>}
                    <span className={g.ok ? "under" : ""}>{g.a}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
      {waiting.length > 0 && (
        <p className="small muted" style={{ marginBottom: 0 }}>
          Not answered yet ({waiting.length}): {waiting.join(", ")}
        </p>
      )}
      {older > 0 && <p className="small muted" style={{ marginBottom: 0 }}>+{older} guesses at an earlier version of the question (hidden).</p>}
      <button className="btn ghost compact mt" onClick={load}><Icon name="mull" size={18} /> Refresh</button>
    </div>
  );
}

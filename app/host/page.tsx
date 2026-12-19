"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Hole } from "@/lib/game";
import { getHostPin, hostCall, useGame } from "@/components/useGame";

export default function Host() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    if (!getHostPin()) return setAuthed(false);
    hostCall("login").then(() => setAuthed(true), () => setAuthed(false));
  }, []);
  if (authed === null) return <p className="muted">Checking…</p>;
  return authed ? <HostPanel /> : <PinPad onOk={() => setAuthed(true)} />;
}

function PinPad({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const tryPin = async () => {
    localStorage.setItem("pg-host-pin", pin);
    try {
      await hostCall("login");
      onOk();
    } catch {
      localStorage.removeItem("pg-host-pin");
      setErr("Wrong PIN");
      setPin("");
    }
  };
  return (
    <>
      <h1>🔒 Host</h1>
      <p className="sub">Anil only.</p>
      <form onSubmit={(e) => { e.preventDefault(); tryPin(); }} className="stack">
        <input className="text" inputMode="numeric" type="password" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} placeholder="PIN" />
        <button className="btn big primary" disabled={!pin}>Unlock</button>
        {err && <div className="banner err">{err}</div>}
      </form>
      <Link href="/" className="btn ghost" style={{ marginTop: 16 }}>← Back</Link>
    </>
  );
}

function HostPanel() {
  const { state, setConfig, refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [newName, setNewName] = useState("");
  const [newTeam, setNewTeam] = useState("");
  const [gate, setGate] = useState<{ question: string; answers: string; hint: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    hostCall("getGate").then((r) => {
      const g = (r as unknown as { gate: { question: string; answers: string[]; hint: string } }).gate;
      setGate({ question: g.question, answers: g.answers.join(", "), hint: g.hint });
    });
  }, []);

  const act = async (action: string, body: Record<string, unknown> = {}, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await hostCall(action, body);
      if (r.config) setConfig(r.config);
      else refresh();
      if (ok) setMsg({ text: ok });
      return true;
    } catch (e) {
      setMsg({ text: (e as Error).message, err: true });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!state) return <p className="muted">Loading…</p>;
  const { config, entries } = state;
  const players = [...config.players].sort((a, b) => a.name.localeCompare(b.name));
  const teamOf = (id: string | null) => config.teams.find((t) => t.id === id);
  const solvedCount = Object.values(entries).filter((e) => e.solved).length;
  const bonusCount = Object.values(entries).filter((e) => e.bonus).length;

  return (
    <>
      <div className="spread">
        <h1>🔧 Host</h1>
        <Link href="/" className="btn ghost small" style={{ minHeight: 40 }}>Done</Link>
      </div>
      <p className="sub">Phase: <b>{config.phase}</b> · {config.players.filter((p) => p.here).length} here · {config.teams.length} teams</p>
      {msg && <div className={`banner ${msg.err ? "err" : ""}`}>{msg.text}</div>}

      <div className="row">
        <Link href="/teams" className="btn grow gold">🎲 Captain draw</Link>
        <Link href="/" className="btn grow">⛳ Fix scores</Link>
      </div>
      <p className="small muted">To fix a score: Score → Switch → pick any team.</p>

      {/* ---------- Gate question ---------- */}
      <h2>🎂 Entry question about you</h2>
      <div className="card">
        {gate ? (
          <form onSubmit={(e) => { e.preventDefault(); act("setGate", gate, "Question saved"); }}>
            <label className="f">Question</label>
            <input className="text" value={gate.question} onChange={(e) => setGate({ ...gate, question: e.target.value })} placeholder="e.g. What was Anil's first car?" />
            <label className="f">Accepted answers (comma-separated, case/punctuation ignored)</label>
            <input className="text" value={gate.answers} onChange={(e) => setGate({ ...gate, answers: e.target.value })} placeholder="e.g. civic, honda civic" />
            <label className="f">Hint (shown after 2 wrong tries)</label>
            <input className="text" value={gate.hint} onChange={(e) => setGate({ ...gate, hint: e.target.value })} />
            <button className="btn primary" style={{ marginTop: 10, width: "100%" }} disabled={busy}>Save question</button>
          </form>
        ) : <span className="muted">Loading…</span>}
        <p className="small muted" style={{ marginBottom: 0 }}>
          {solvedCount} in · {bonusCount} got it first try (+1 mulligan). If no question is set, people walk straight in.
        </p>
      </div>

      {/* ---------- Players ---------- */}
      <h2>👥 Players</h2>
      <form className="row" onSubmit={async (e) => {
        e.preventDefault();
        if (await act("addPlayer", { name: newName, teamId: newTeam || undefined }, `Added ${newName}`)) setNewName("");
      }}>
        <input className="text grow" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a late arrival" />
        {config.teams.length > 0 && (
          <select className="text" style={{ width: 120 }} value={newTeam} onChange={(e) => setNewTeam(e.target.value)}>
            <option value="">No team</option>
            {config.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <button className="btn primary" disabled={busy || !newName.trim()}>Add</button>
      </form>
      <div className="card" style={{ marginTop: 10, padding: 8 }}>
        {players.map((p) => {
          const isCap = config.teams.some((t) => t.captainId === p.id);
          const e = entries[p.id];
          return (
            <div key={p.id} style={{ padding: "8px 4px", borderBottom: "1px solid var(--line)" }}>
              <div className="spread">
                <div className="grow">
                  <b>{p.name}</b> {isCap && <span className="pill cap">CAPT</span>} {e?.bonus && "🎂+1"}
                  <div className="small muted">{teamOf(p.teamId)?.name ?? "no team"}{e?.solved ? " · in" : ""}</div>
                </div>
                <button className={`toggle na ${p.na ? "on" : ""}`} onClick={() => act("setNA", { playerId: p.id, na: !p.na })}>NA</button>
                <button className={`toggle ${p.here ? "on" : ""}`} onClick={() => act("setHere", { playerId: p.id, here: !p.here })}>{p.here ? "Here" : "Away"}</button>
              </div>
              {config.teams.length > 0 && !isCap && (
                <select className="text" style={{ marginTop: 6, minHeight: 40 }} value={p.teamId ?? ""} onChange={(ev) => act("assign", { playerId: p.id, teamId: ev.target.value })}>
                  <option value="">— no team —</option>
                  {config.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              )}
            </div>
          );
        })}
      </div>

      {/* ---------- Teams ---------- */}
      {config.teams.length > 0 && (
        <>
          <h2>🏷️ Team names</h2>
          <div className="card stack">
            {config.teams.map((t) => (
              <input key={t.id} className="text" defaultValue={t.name} onBlur={(e) => e.target.value !== t.name && act("renameTeam", { teamId: t.id, name: e.target.value }, "Renamed")} />
            ))}
          </div>
        </>
      )}

      {/* ---------- Course ---------- */}
      <h2>🗺️ Course &amp; pars</h2>
      {config.holes.map((h, i) => (
        <div key={h.id} className="card">
          <div className="spread">
            <div className="grow"><b>{i + 1}. {h.name}</b><div className="small muted">{h.drink} · par {h.par}{h.time ? ` · ${h.time}` : ""}</div></div>
            <button className="btn ghost small" style={{ minHeight: 40 }} onClick={() => setEditing(editing === h.id ? null : h.id)}>{editing === h.id ? "Close" : "Edit"}</button>
          </div>
          {editing === h.id && <HoleEditor hole={h} busy={busy} first={i === 0} last={i === config.holes.length - 1} act={act} />}
        </div>
      ))}
      <button className="btn" style={{ width: "100%", marginTop: 10 }} disabled={busy} onClick={() => act("addHole", {}, "Hole added — edit it above")}>＋ Add a hole</button>

      {/* ---------- Danger ---------- */}
      <h2>⚠️ Danger zone</h2>
      <div className="stack">
        <button className="btn danger" style={{ width: "100%" }} onClick={() => confirm("Undo all teams and captains?") && act("resetTeams", {}, "Teams reset")}>Reset teams &amp; captains</button>
        <button className="btn danger" style={{ width: "100%" }} onClick={() => confirm("Wipe EVERY score? Can't be undone.") && act("resetScores", {}, "Scores wiped")}>Wipe all scores</button>
        <button className="btn danger" style={{ width: "100%" }} onClick={() => confirm("Make everyone answer the question again (and clear bonus mulligans)?") && act("resetEntries", {}, "Entry answers reset")}>Reset entry answers</button>
        <button className="btn ghost" style={{ width: "100%" }} onClick={() => { localStorage.removeItem("pg-host-pin"); location.reload(); }}>Lock host screen</button>
      </div>
    </>
  );
}

function HoleEditor({ hole, busy, first, last, act }: {
  hole: Hole; busy: boolean; first: boolean; last: boolean;
  act: (a: string, b?: Record<string, unknown>, ok?: string) => Promise<boolean>;
}) {
  const [h, setH] = useState(hole);
  const f = (k: keyof Hole, label: string, type = "text") => (
    <>
      <label className="f">{label}</label>
      <input className="text" type={type} inputMode={type === "number" ? "numeric" : undefined} value={String(h[k] ?? "")} onChange={(e) => setH({ ...h, [k]: type === "number" ? Number(e.target.value) : e.target.value })} />
    </>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); act("updateHole", { hole: h }, "Hole saved"); }}>
      {f("name", "Name")}
      {f("address", "Address")}
      {f("drink", "Drink")}
      {f("na", "NA option")}
      {f("par", "Par", "number")}
      {f("time", "Time (approx)")}
      {f("hazard", "Hazard (optional)")}
      <button className="btn primary" style={{ width: "100%", marginTop: 10 }} disabled={busy}>Save</button>
      <div className="row" style={{ marginTop: 8 }}>
        <button type="button" className="btn grow" disabled={busy || first} onClick={() => act("moveHole", { holeId: hole.id, dir: "up" })}>↑</button>
        <button type="button" className="btn grow" disabled={busy || last} onClick={() => act("moveHole", { holeId: hole.id, dir: "down" })}>↓</button>
        <button type="button" className="btn danger grow" disabled={busy} onClick={() => confirm(`Remove ${hole.name}?`) && act("removeHole", { holeId: hole.id }, "Removed")}>Remove</button>
      </div>
    </form>
  );
}

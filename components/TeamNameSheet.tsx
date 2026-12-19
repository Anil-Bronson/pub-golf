"use client";
import { useState } from "react";
import { BIRTHDAY_TEAM_NAME, Config, TEAM_NAMES, TEAM_NAME_MAX } from "@/lib/game";

/** Bottom sheet where a captain types a team name or picks one of the ready-made ones. */
export default function TeamNameSheet({ config, teamId, onClose, onSaved }: {
  config: Config;
  teamId: string;
  onClose: () => void;
  onSaved: (c: Config) => void;
}) {
  const team = config.teams.find((t) => t.id === teamId);
  const [name, setName] = useState(team?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!team) return null;

  const taken = new Set(config.teams.filter((t) => t.id !== teamId).map((t) => t.name.toLowerCase()));
  const ideas = [BIRTHDAY_TEAM_NAME, ...TEAM_NAMES].filter((n) => !taken.has(n.toLowerCase()));

  const save = async (value: string) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ teamId, name: value }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Couldn't save the name");
      onSaved(j.config);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet pop" onClick={(e) => e.stopPropagation()}>
        <div className="spread">
          <b style={{ fontSize: 20 }}>✏️ Name your team</b>
          <button className="btn ghost" style={{ minHeight: 40 }} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); save(name); }} style={{ marginTop: 10 }}>
          <input className="text" value={name} maxLength={TEAM_NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Type a name" />
          <button className="btn big primary" style={{ marginTop: 10 }} disabled={busy || !name.trim()}>
            {busy ? "Saving…" : "Save name"}
          </button>
        </form>
        {err && <div className="banner err" style={{ marginTop: 10 }}>{err}</div>}
        <div className="small muted" style={{ marginTop: 14 }}>…or tap one to use it</div>
        <div className="chips">
          {ideas.map((n) => (
            <button key={n} className="chip" disabled={busy} onClick={() => save(n)}>{n}</button>
          ))}
          <button className="chip bon on" disabled={busy || !ideas.length} onClick={() => save(ideas[Math.floor(Math.random() * ideas.length)])}>🎲 Surprise me</button>
        </div>
      </div>
    </div>
  );
}

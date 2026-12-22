"use client";
import { useState } from "react";
import Icon from "./Icon";
import { useGame } from "./useGame";

/** One big "I'm here" button. Only people who tap it (or whom the host adds) go in the team draw. */
export default function CheckIn({ me }: { me: string | null }) {
  const { state, setConfig } = useGame();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const p = state?.config.players.find((x) => x.id === me);
  if (!p || p.teamId) return null;

  const mark = async (here: boolean) => {
    setBusy(true);
    setErr(false);
    try {
      const r = await fetch("/api/here", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: p.id, here }),
      });
      if (!r.ok) throw new Error();
      setConfig((await r.json()).config);
    } catch {
      setErr(true);
    } finally {
      setTimeout(() => setBusy(false), 800); // a double tap mustn't undo the check-in
    }
  };

  return (
    <div className="stack">
      {p.here ? (
        <div className="hostrow sent">
          <Icon name="check" size={28} />
          <span className="grow">You&apos;re in for the team draw</span>
          {!p.birthday && <button className="btn ghost compact" disabled={busy} onClick={() => mark(false)}>Not here yet</button>}
        </div>
      ) : (
        <button className="ticket" disabled={busy} onClick={() => mark(true)}>
          <Icon name="hand" size={40} />
          <span><b>I&apos;m here</b><span>Tap when you arrive, or you won&apos;t get a team</span></span>
        </button>
      )}
      {err && <div className="banner err">Didn&apos;t send. Check your signal and tap again.</div>}
    </div>
  );
}

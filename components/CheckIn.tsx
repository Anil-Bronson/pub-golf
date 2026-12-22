"use client";
import { useState } from "react";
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
        <div className="hostsent">
          <span className="grow">✅ You&apos;re in for the team draw</span>
          {!p.birthday && <button className="btn ghost small" disabled={busy} onClick={() => mark(false)}>Not here yet</button>}
        </div>
      ) : (
        <>
          <button className="btn big gold checkin" disabled={busy} onClick={() => mark(true)}>
            <span>🙋 I&apos;M HERE<span className="hostsub">Tap when you arrive, or you won&apos;t get a team</span></span>
          </button>
        </>
      )}
      {err && <div className="banner err">Didn&apos;t send. Check your signal and tap again.</div>}
    </div>
  );
}

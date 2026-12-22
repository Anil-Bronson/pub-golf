"use client";
import { useEffect, useState } from "react";
import type { Broadcast } from "@/lib/game";
import Icon from "./Icon";
import { shortName as short } from "./Scorecard";
import { getHostPin, hostCall, useGame } from "./useGame";

/** After a press the button turns into "sent / undo" for this long, so a double tap can't skip a bar. */
const LOCK_MS = 12000;
/** Right after any press everything ignores taps, so mashing can't hit whatever button appears next. */
const COOL_MS = 1500;

/** Host-only, on every page: one big button that moves everyone to the next bar. */
export default function HostNext() {
  const { state, setBroadcast } = useGame();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<{ to: string; from: string | null } | null>(null);

  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), LOCK_MS);
    return () => clearTimeout(t);
  }, [sent]);

  if (!state || state.config.phase !== "play" || !getHostPin()) return null;
  const { holes } = state.config;
  const nowId = state.broadcast.nowHoleId;
  const now = holes.findIndex((h) => h.id === nowId);
  const next = holes[now + 1]; // nothing started yet (-1) means hole 1

  const send = async (action: string, body: Record<string, unknown>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = (await hostCall(action, body)) as unknown as { broadcast: Broadcast };
      setBroadcast(r.broadcast);
      done();
    } catch {
      setErr("Didn't send. Check your signal and tap again.");
      setBusy(false);
      return;
    }
    setTimeout(() => setBusy(false), COOL_MS);
  };

  const go = (holeId: string | null, undo = false) =>
    send("setNow", { holeId }, () => {
      setSent(undo || !holeId ? null : { to: holeId, from: now < 0 ? null : nowId });
    });
  const running = !!state.broadcast.lastCall;

  const at = sent && holes.findIndex((h) => h.id === sent.to);
  return (
    <div className="hostnext">
      {sent && at !== null && at >= 0 ? (
        <div className="hostrow sent">
          <Icon name="check" size={28} />
          <span className="grow">Everyone knows: hole {at + 1}, {short(holes[at].name)}</span>
          <button className="btn" disabled={busy} onClick={() => go(sent.from, true)}>Oops, undo</button>
        </div>
      ) : next ? (
        <button className="ticket" disabled={busy} onClick={() => go(next.id)}>
          <span className="grow"><b>{now < 0 ? "Start hole 1" : `Next hole: ${now + 2}`}</b><span>{short(next.name)}. Tap on arrival.</span></span>
          <Icon name="arrow" size={34} />
        </button>
      ) : (
        <div className="hostrow sent"><Icon name="flag" size={28} /><span className="grow">Last hole. Nothing left to press.</span></div>
      )}
      {now >= 0 && !sent && (
        running ? (
          <div className="hostrow mt">
            <span>Last call is running</span>
            <button className="btn compact" disabled={busy} onClick={() => send("cancelLastCall", {}, () => {})}>Cancel</button>
          </div>
        ) : (
          <button className="btn compact full" style={{ marginTop: 8 }} disabled={busy} onClick={() => send("lastCall", {}, () => {})}><Icon name="clock" /> Last call, 10 minutes</button>
        )
      )}
      {err && <div className="banner err mt">{err}</div>}
    </div>
  );
}

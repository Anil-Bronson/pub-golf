"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fmtToPar, teamStandings } from "@/lib/game";
import HostNext from "./HostNext";
import Icon, { type IconName } from "./Icon";
import LastCall from "./LastCall";
import { shortName } from "./Scorecard";
import { useGame } from "./useGame";

const buzz = (pattern: number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
};

export const mapsUrl = (name: string, address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name.split(" — ")[0]}, ${address}, North Vancouver, BC`)}`;

/** App-wide overlays: "we're here now" + host announcement banner, and the new-leader toast. */
export default function Overlays() {
  const { state } = useGame();
  const path = usePathname();
  const [seenMsg, setSeenMsg] = useState<number | null>(null);
  const [toast, setToast] = useState<{ icon: IconName; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showToast = (icon: IconName, text: string) => {
    setToast({ icon, text });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };
  const prevNow = useRef<string | null | undefined>(undefined);
  const prevLeader = useRef<string | null | undefined>(undefined);
  const [a2hs, setA2hs] = useState(false);
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    setA2hs(!standalone && !localStorage.getItem("pg-a2hs"));
  }, []);

  useEffect(() => setSeenMsg(Number(localStorage.getItem("pg-seen-msg") ?? 0)), []);

  // Buzz once when a new announcement arrives.
  const msgId = state?.broadcast.msgId ?? 0;
  const lastBuzzed = useRef<number | null>(null);
  useEffect(() => {
    if (!state) return;
    // First data load: remember the current message without buzzing (browsers block it before a tap anyway).
    if (lastBuzzed.current === null) {
      lastBuzzed.current = msgId;
      return;
    }
    if (seenMsg === null || !state.broadcast.message) return;
    if (msgId > seenMsg && lastBuzzed.current !== msgId) {
      lastBuzzed.current = msgId;
      buzz([120, 60, 120]);
    }
  }, [msgId, seenMsg, state]);

  // New-leader alert: only when a different team takes sole possession of first.
  useEffect(() => {
    if (!state) return;
    const s = teamStandings(state.config, state.cells).filter((x) => x.playing > 0);
    const leader = s.length && (s.length === 1 || s[0].avgToPar < s[1].avgToPar) ? s[0] : null;
    const id = leader?.team.id ?? null;
    if (prevLeader.current !== undefined && id && id !== prevLeader.current) {
      showToast("trophy", `${leader!.team.name} take the lead (${fmtToPar(leader!.avgToPar)})`);
      buzz([200, 80, 200, 80, 200]);
    }
    if (id || prevLeader.current === undefined) prevLeader.current = id;
  }, [state]);

  // Everyone's phone pops up (and buzzes) when the host moves to the next bar.
  const nowId = state ? state.broadcast.nowHoleId : undefined;
  useEffect(() => {
    if (!state || nowId === undefined) return;
    const i = state.config.holes.findIndex((h) => h.id === nowId);
    if (prevNow.current !== undefined && nowId !== prevNow.current && i >= 0) {
      showToast("pin", `Hole ${i + 1}: ${state.config.holes[i].name.split(" — ")[0]}`);
      buzz([120, 60, 120]);
    }
    prevNow.current = nowId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowId]);

  // Last call: pop up and buzz once when it starts.
  const lastCall = state ? (state.broadcast.lastCall ?? null) : undefined;
  const prevCall = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    if (lastCall === undefined) return;
    if (prevCall.current !== undefined && lastCall && lastCall !== prevCall.current) {
      showToast("clock", "Last call! 10 minutes");
      buzz([300, 100, 300, 100, 300]);
    }
    prevCall.current = lastCall;
  }, [lastCall]);

  if (!state || path.startsWith("/qr") || path.startsWith("/receipt")) return null;
  const b = state.broadcast;
  const now = state.config.holes.find((h) => h.id === b.nowHoleId);
  const nowIdx = now ? state.config.holes.indexOf(now) + 1 : 0;
  const showMsg = !!b.message && seenMsg !== null && b.msgId > seenMsg;
  const dismiss = () => {
    localStorage.setItem("pg-seen-msg", String(b.msgId));
    setSeenMsg(b.msgId);
  };

  return (
    <>
      {(now || showMsg || b.lastCall) && (
        <div className="bcast">
          {showMsg && (
            <button className="strip msg" onClick={dismiss}>
              <span className="row"><Icon name="megaphone" /> {b.message}</span>
              <Icon name="x" size={20} />
            </button>
          )}
          {now && (
            <a className="strip" href={mapsUrl(now.name, now.address)} target="_blank" rel="noreferrer">
              <span><span className="here">Now, hole {nowIdx}:</span> {shortName(now.name)}</span>
              <span className="row nowrap" style={{ gap: 4 }}><Icon name="pin" size={18} /> Maps</span>
            </a>
          )}
          {b.lastCall && <LastCall until={b.lastCall} next={state.config.holes[nowIdx] && shortName(state.config.holes[nowIdx].name)} />}
        </div>
      )}
      <HostNext />
      {a2hs && path === "/" && (
        <button className="strip tip" onClick={() => { localStorage.setItem("pg-a2hs", "1"); setA2hs(false); }}>
          <span>Tip: Share, then <b>Add to Home Screen</b></span>
          <Icon name="x" size={20} />
        </button>
      )}
      {toast && <div className="toast pop" role="status" onClick={() => setToast(null)}><Icon name={toast.icon} size={26} /> {toast.text}</div>}
    </>
  );
}

"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fmtToPar, teamStandings } from "@/lib/game";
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
  const [toast, setToast] = useState<string | null>(null);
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
      setToast(`📣 ${leader!.team.name} take the lead! (${fmtToPar(leader!.avgToPar)})`);
      buzz([200, 80, 200, 80, 200]);
      setTimeout(() => setToast(null), 5000);
    }
    if (id || prevLeader.current === undefined) prevLeader.current = id;
  }, [state]);

  if (!state || path.startsWith("/qr")) return null;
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
      {(now || showMsg) && (
        <div className="bcast">
          {showMsg && (
            <div className="bmsg pop" onClick={dismiss}>
              <span>📢 {b.message}</span>
              <span className="small" style={{ opacity: 0.7 }}>tap ✕</span>
            </div>
          )}
          {now && (
            <a className="bnow" href={mapsUrl(now.name, now.address)} target="_blank" rel="noreferrer">
              <span>📍 <b>NOW · Hole {nowIdx}:</b> {now.name.split(" — ")[0]}</span>
              <span className="small">Maps ›</span>
            </a>
          )}
        </div>
      )}
      {a2hs && path === "/" && (
        <div className="bcast" style={{ position: "static" }}>
          <div className="bnow" onClick={() => { localStorage.setItem("pg-a2hs", "1"); setA2hs(false); }}>
            <span>📲 Tip: Share → <b>Add to Home Screen</b> so it opens like an app</span>
            <span className="small">✕</span>
          </div>
        </div>
      )}
      {toast && <div className="toast pop" onClick={() => setToast(null)}>{toast}</div>}
    </>
  );
}

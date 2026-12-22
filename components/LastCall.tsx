"use client";
import { useEffect, useState } from "react";

const GONE_MS = 30 * 60 * 1000; // stop nagging if nobody ever pressed Next hole

/** Countdown everyone sees after the host taps Last call. Disappears when the host moves to the next hole. */
export default function LastCall({ until, next }: { until: number; next?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.ceil((until - now) / 1000);
  if (left * 1000 < -GONE_MS) return null;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div className={`lastcall ${left <= 60 ? "hurry" : ""}`}>
      <span className="grow">
        {left > 0 ? "⏰ LAST CALL" : "🚶 TIME TO GO"}
        <span className="hostsub">{next ? `${left > 0 ? "Finish up. Next" : "Follow the group to"}: ${next}` : "Finish your drink!"}</span>
      </span>
      {left > 0 && <span className="clock">{clock}</span>}
    </div>
  );
}

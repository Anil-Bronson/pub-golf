"use client";
import dynamic from "next/dynamic";
import { BONUSES, PENALTIES } from "@/lib/game";
import Icon from "@/components/Icon";
import { mapsUrl } from "@/components/Overlays";
import { HoleCard } from "@/components/Scorecard";
import { useGame } from "@/components/useGame";

// Leaflet only runs in the browser.
const RouteMap = dynamic(() => import("@/components/RouteMap"), {
  ssr: false,
  loading: () => <div className="mapframe routemap" />,
});

export default function Course() {
  const { state } = useGame();
  if (!state) return <p className="muted">Loading…</p>;
  const { holes } = state.config;
  const par = holes.reduce((s, h) => s + h.par, 0);
  const now = holes.findIndex((h) => h.id === state.broadcast.nowHoleId);
  return (
    <>
      <h1>Course guide</h1>
      <p className="sub">{holes.length} holes, par {par}. Lower Lonsdale, North Vancouver.</p>

      <div className="split">
        <div className="stick"><RouteMap holes={holes} nowHoleId={state.broadcast.nowHoleId} /></div>
        <div>
          <h2>The holes</h2>
          <div className="guide">
            {holes.map((h, i) => (
              <HoleCard
                key={h.id}
                n={i + 1}
                hole={h}
                status={i === now ? "now" : now >= 0 && i === now + 1 ? "next" : undefined}
                hazard={state.config.hazardMode === "deck" ? "Captains draw a hazard card when you get there" : h.hazard}
              >
                {h.address && (
                  <a className="spread" style={{ minHeight: 32, textDecoration: "none" }} href={mapsUrl(h.name, h.address)} target="_blank" rel="noreferrer">
                    {h.address} <span className="row nowrap" style={{ gap: 4 }}><Icon name="pin" size={18} /> Maps</span>
                  </a>
                )}
              </HoleCard>
            ))}
          </div>

          <h2>House rules</h2>
          <div className="ledger">
            <div><b>One sip is one stroke.</b> Finish the drink in as few sips as you can. Lowest total wins.</div>
            <div><b>The Opener.</b> Everyone brings a tall boy. That&apos;s hole 1, par {holes[0]?.par ?? 6}.</div>
            <div><b>Captains</b> enter scores for their whole team. Team score is the average per player.</div>
            <div><b>Didn&apos;t finish?</b> You score par or your sips, whichever is higher, plus 3. Other penalties stack on top.</div>
            <div><b>Non-drinkers</b> play the no-alcohol drink at every stop, same par.</div>
            <div><b>Birthday mulligan.</b> One per player (Anil gets two). It turns any hole into par.</div>
          </div>

          <h2>Penalties</h2>
          <div className="ledger">
            {PENALTIES.map((p) => (
              <div key={p.id} className="row"><Icon name={p.id} className="over" /><span className="grow">{p.label}</span><b className="over">+{p.v}</b></div>
            ))}
          </div>
          <h2>Bonuses</h2>
          <div className="ledger">
            {BONUSES.map((p) => (
              <div key={p.id} className="row"><Icon name={p.id} className="under" /><span className="grow">{p.label}</span><b className="under">−{p.v}</b></div>
            ))}
          </div>
          <p className="muted mt-l">Drink water, eat something, and get home safe. SeaBus and cabs leave from Lonsdale Quay.</p>
          <a href="/host" className="textbtn"><Icon name="lock" size={18} /> Host</a>
        </div>
      </div>
    </>
  );
}

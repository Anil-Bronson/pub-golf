"use client";
import { BONUSES, PENALTIES } from "@/lib/game";
import { useGame } from "@/components/useGame";
import { mapsUrl as mapUrl } from "@/components/Overlays";
import dynamic from "next/dynamic";

// Leaflet only runs in the browser.
const RouteMap = dynamic(() => import("@/components/RouteMap"), {
  ssr: false,
  loading: () => <div className="card routemap" style={{ display: "grid", placeItems: "center" }}><span className="muted">Loading map…</span></div>,
});


export default function Course() {
  const { state } = useGame();
  if (!state) return <p className="muted">Loading…</p>;
  const { holes } = state.config;
  const par = holes.reduce((s, h) => s + h.par, 0);
  return (
    <>
      <h1>🗺️ The Course</h1>
      <p className="sub">{holes.length} holes · par {par} · Lower Lonsdale, North Van</p>

      <RouteMap holes={holes} nowHoleId={state.broadcast.nowHoleId} />

      {holes.map((h, i) => (
        <div key={h.id} className="card">
          <div className="spread">
            <span className="small muted">HOLE {i + 1}{h.time ? ` · ~${h.time}` : ""}</span>
            <span className="pill par">PAR {h.par}</span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{h.name}</div>
          <div style={{ marginTop: 4 }}>🍺 {h.drink} <span className="muted">· NA: {h.na}</span></div>
          {state.config.hazardMode === "deck" ? (
            <div className="hazard">🃏 Hazard: captains draw a card when you get there</div>
          ) : (
            h.hazard && <div className="hazard">⚠️ {h.hazard}</div>
          )}
          {h.address && (
            <a className="btn" style={{ marginTop: 10, width: "100%", minHeight: 46 }} href={mapUrl(h.name, h.address)} target="_blank" rel="noreferrer">
              📍 {h.address} — open in Maps
            </a>
          )}
        </div>
      ))}

      <h2>📜 Rules</h2>
      <div className="card stack">
        <div><b>1 sip = 1 stroke.</b> Finish the drink in as few sips as you can. Lowest total wins.</div>
        <div><b>The Opener:</b> everyone brings a tall boy. That&apos;s hole 1, par {holes[0]?.par ?? 6}.</div>
        <div><b>Captains</b> enter scores for their whole team. Team score is the average per player.</div>
        <div><b>Didn&apos;t finish?</b> You score par or your sips, whichever is higher, plus 3. Other penalties stack on top.</div>
        <div><b>Non-drinkers</b> play the NA drink at every stop, same par.</div>
        <div><b>🎂 Birthday mulligan:</b> one per player (Anil gets two). It turns any hole into par.</div>
      </div>
      <h2>Penalties</h2>
      <div className="card">
        {PENALTIES.map((p) => (
          <div key={p.id} className="spread member"><span>{p.emoji} {p.label}</span><b className="over">+{p.v}</b></div>
        ))}
      </div>
      <h2>Bonuses</h2>
      <div className="card">
        {BONUSES.map((p) => (
          <div key={p.id} className="spread member"><span>{p.emoji} {p.label}</span><b className="under">−{p.v}</b></div>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>Drink water, eat something, and get home safe. SeaBus and cabs leave from Lonsdale Quay. 🚕</p>
      <p style={{ textAlign: "center" }}><a href="/host" className="small muted">Host</a></p>
    </>
  );
}

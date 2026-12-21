"use client";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { Hole } from "@/lib/game";
import { type LatLng, SAME_SPOT_M, coordsFor, metres, routeLinks, walkPoints } from "@/lib/places";
import { mapsUrl } from "./Overlays";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The crawl on a map: numbered stops joined in order, the current bar glowing, and a "where am I" dot. */
export default function RouteMap({ holes, nowHoleId }: { holes: Hole[]; nowHoleId: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const me = useRef<Leaflet.CircleMarker | null>(null);
  const watch = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState<"off" | "finding" | "on" | "denied">("off");

  // Leaflet needs `window`, so load it in the browser only.
  useEffect(() => {
    let dead = false;
    import("leaflet").then((mod) => {
      if (dead || !box.current || map.current) return;
      L.current = mod;
      const m = mod.map(box.current, { zoomControl: false, attributionControl: true });
      mod.control.zoom({ position: "bottomright" }).addTo(m);
      mod
        // Standard OpenStreetMap tiles (no key); CSS darkens them to match the site.
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(m);
      layer.current = mod.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    });
    return () => {
      dead = true;
      if (watch.current !== null) navigator.geolocation?.clearWatch(watch.current);
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Street-following line between stops; refetched only when a stop moves. undefined = still loading.
  const [walk, setWalk] = useState<LatLng[][] | null | undefined>(undefined);
  const layout = JSON.stringify(walkPoints(holes));
  useEffect(() => {
    let stale = false;
    setWalk(undefined);
    fetch("/api/route", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => !stale && setWalk(j.legs ?? null))
      .catch(() => !stale && setWalk(null));
    return () => {
      stale = true;
    };
  }, [layout]);

  // Draw (and redraw when the course or the current bar changes).
  const fitted = useRef(false);
  useEffect(() => {
    const m = map.current, lib = L.current, g = layer.current;
    if (!ready || !m || !lib || !g) return;
    g.clearLayers();
    const stops = holes.map((h, i) => ({ h, i, c: coordsFor(h) })).filter((s) => s.c) as { h: Hole; i: number; c: [number, number] }[];
    if (!stops.length) return;
    const nowIdx = holes.findIndex((h) => h.id === nowHoleId);

    // Straight lines only as a fallback when directions couldn't be loaded.
    const line = walk === undefined ? [] : (walk ?? [walkPoints(holes)]);
    lib.polyline(line, { color: "#4ade80", weight: 4, opacity: 0.8, dashArray: "2 9", lineCap: "round" }).addTo(g);

    // Stops in the same building (Copperpenny + Shaketown) share one pin labelled "6·7".
    const groups: { c: [number, number]; items: { h: Hole; i: number }[] }[] = [];
    for (const st of stops) {
      const near = groups.find((gr) => metres(gr.c, st.c) < SAME_SPOT_M);
      if (near) near.items.push({ h: st.h, i: st.i });
      else groups.push({ c: st.c, items: [{ h: st.h, i: st.i }] });
    }
    for (const { c, items } of groups) {
      const idxs = items.map((x) => x.i);
      const state = idxs.includes(nowIdx) ? "now" : nowIdx >= 0 && idxs.every((i) => i < nowIdx) ? "done" : "";
      const label = idxs.map((i) => i + 1).join("·");
      const w = 30 + (items.length - 1) * 16;
      const icon = lib.divIcon({ className: "", html: `<div class="pin ${state}" style="width:${w}px">${label}</div>`, iconSize: [w, 30], iconAnchor: [w / 2, 15] });
      const popup = items
        .map(
          ({ h, i }) =>
            `<b>${i + 1}. ${esc(h.name)}</b><br><span class="muted">${h.time ? `~${esc(h.time)} · ` : ""}par ${h.par}</span>` +
            `<br>🍺 ${esc(h.drink)}<br><a href="${esc(mapsUrl(h.name, h.address))}" target="_blank" rel="noreferrer">Directions ›</a>`,
        )
        .join('<hr style="border:0;border-top:1px solid #2a4535;margin:8px 0">');
      lib.marker(c, { icon, zIndexOffset: state === "now" ? 1000 : 0 }).bindPopup(popup).addTo(g);
    }
    if (me.current) me.current.addTo(g);
    if (!fitted.current) {
      m.fitBounds(lib.latLngBounds(stops.map((s) => s.c)), { padding: [36, 36], maxZoom: 17 });
      fitted.current = true;
    }
  }, [ready, holes, nowHoleId, walk]);

  const locate = () => {
    const m = map.current, lib = L.current;
    if (!m || !lib || !navigator.geolocation) return setLocating("denied");
    if (watch.current !== null) {
      // Already tracking: just jump back to the dot.
      if (me.current) m.setView(me.current.getLatLng(), Math.max(m.getZoom(), 17));
      return;
    }
    setLocating("finding");
    let first = true;
    watch.current = navigator.geolocation.watchPosition(
      (pos) => {
        const ll: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        if (!me.current) me.current = lib.circleMarker(ll, { radius: 8, color: "#fff", weight: 3, fillColor: "#60a5fa", fillOpacity: 1 });
        me.current.setLatLng(ll).addTo(layer.current!);
        if (first) m.setView(ll, Math.max(m.getZoom(), 17));
        first = false;
        setLocating("on");
      },
      () => {
        setLocating("denied");
        watch.current = null;
      },
      { enableHighAccuracy: true, maximumAge: 10000 },
    );
  };

  const routes = routeLinks(holes);
  const missing = holes.filter((h) => !coordsFor(h));

  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ position: "relative" }}>
        <div ref={box} className="routemap" />
        <button className="mapbtn" onClick={locate}>
          {locating === "finding" ? "Finding you…" : locating === "on" ? "📍 Me" : "📍 Where am I?"}
        </button>
      </div>
      <div style={{ padding: 12 }} className="stack">
        {locating === "denied" && <div className="small muted">Couldn&apos;t get your location. Allow location for this site in your browser settings.</div>}
        {routes.map((r) => (
          <a key={r.from} className="btn primary" href={r.url} target="_blank" rel="noreferrer">
            🚶 {routes.length > 1 ? `Walk holes ${r.from}–${r.to}` : "Whole route"} in Google Maps
          </a>
        ))}
        {missing.length > 0 && (
          <div className="small muted">Not on the map yet: {missing.map((h) => h.name.split(" — ")[0]).join(", ")} (no address).</div>
        )}
      </div>
    </div>
  );
}

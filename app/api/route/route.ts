import { NextResponse } from "next/server";
import { type LatLng, parseWalk, walkPoints } from "@/lib/places";
import { getConfig, getWalk, saveWalk } from "@/lib/store";

export const dynamic = "force-dynamic";

// If the directions service is down, don't let 30 phones hammer it.
let retryAt = 0;

/** Street-following walking line between the stops. Looked up once per course layout, then stored. */
export async function GET() {
  const pts = walkPoints((await getConfig()).holes);
  if (pts.length < 2) return NextResponse.json({ legs: [] });
  const key = pts.map((p) => p.join(",")).join(";");
  const saved = await getWalk();
  if (saved?.key === key) return NextResponse.json({ legs: saved.legs });
  if (Date.now() < retryAt) return NextResponse.json({ legs: null });
  let legs: LatLng[][] | null = null;
  try {
    const path = pts.map(([lat, lng]) => `${lng},${lat}`).join(";");
    const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${path}?overview=false&geometries=geojson&steps=true`, {
      headers: { "User-Agent": "pubgolf-site/1.0" },
      signal: AbortSignal.timeout(6000),
    });
    legs = parseWalk(await r.json(), pts);
  } catch {}
  if (legs) await saveWalk({ key, legs });
  else retryAt = Date.now() + 30000;
  return NextResponse.json({ legs });
}

import type { Hole } from "./game";

/** Pins for the planned bars (OpenStreetMap lookups, Dec 2026). Keyed by normalised address. */
export const KNOWN_SPOTS: Record<string, [number, number]> = {
  "123a 1st st e": [49.3113326, -123.0779005], // Streetcar Brewing
  "226 esplanade e": [49.3094695, -123.0752811], // La Cervecería Astilleros
  "312 esplanade e": [49.3083458, -123.0726779], // Beere Brewing
  "266 1st st e": [49.3096697, -123.0729652], // North Point Brewing
  // Copperpenny and Shaketown share 288 Esplanade E; nudged ~15 m apart so both pins show.
  "103-288 esplanade e": [49.3088328, -123.0737205],
  "105-288 esplanade e": [49.3088328, -123.0733205],
  "8 lonsdale ave": [49.3101882, -123.0800154], // Tap & Barrel Shipyards
};

export const normAddress = (a: string) => a.toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();

/** Where to pin a hole on the map, or null if its address isn't known yet. */
export function coordsFor(h: Hole): [number, number] | null {
  if (typeof h.lat === "number" && typeof h.lng === "number") return [h.lat, h.lng];
  return KNOWN_SPOTS[normAddress(h.address ?? "")] ?? null;
}

export type LatLng = [number, number];

/** Rough distance in metres (fine at bar-crawl scale). */
export const metres = (a: LatLng, b: LatLng) =>
  Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));

/** Stops closer than this share a pin (same building). */
export const SAME_SPOT_M = 30;

/** Pinned stops in walking order; a stop in the same building as the one before adds no walk. */
export function walkPoints(holes: Hole[]): LatLng[] {
  const out: LatLng[] = [];
  for (const h of holes) {
    const c = coordsFor(h);
    if (c && (!out.length || metres(out[out.length - 1], c) >= SAME_SPOT_M)) out.push(c);
  }
  return out;
}

/**
 * The hole after the current one, and which walk (index into the legs between walkPoints) leads there.
 * `leg` is null when there's nothing to draw: same building, or either stop isn't on the map.
 */
export function nextWalk(holes: Hole[], nowHoleId: string | null): { now: number; next: number; leg: number | null } | null {
  const now = holes.findIndex((h) => h.id === nowHoleId);
  if (now < 0 || now + 1 >= holes.length) return null;
  const next = now + 1;
  if (!coordsFor(holes[now]) || !coordsFor(holes[next])) return { now, next, leg: null };
  const from = walkPoints(holes.slice(0, next)).length;
  const to = walkPoints(holes.slice(0, next + 1)).length;
  return { now, next, leg: to > from ? from - 1 : null };
}

/** One street-following line per walk from an OSRM reply, tied to the pins at both ends. Null if unusable. */
export function parseWalk(reply: unknown, pts: LatLng[]): LatLng[][] | null {
  type Leg = { steps: { geometry: { coordinates: [number, number][] } }[] };
  const legs = (reply as { routes?: { legs?: Leg[] }[] } | null)?.routes?.[0]?.legs;
  if (!legs || legs.length !== pts.length - 1) return null;
  return legs.map((l, i) => [
    pts[i],
    ...l.steps.flatMap((s) => s.geometry.coordinates.map(([lng, lat]): LatLng => [lat, lng])),
    pts[i + 1],
  ]);
}

/** Google Maps only takes 3 stops between start and finish when a link opens in a phone browser. */
const MAX_STOPS_PER_LINK = 5;

/**
 * Google Maps walking directions through every pinned stop, in order. Split into links of up to
 * 5 stops; each part starts where the last one ended. `from`/`to` are hole numbers.
 */
export function routeLinks(holes: Hole[]): { from: number; to: number; url: string }[] {
  // Bar name + address so Google labels each stop by name (not raw coordinates).
  const pts = holes
    .map((h, i) => ({ h, n: i + 1 }))
    .filter(({ h }) => coordsFor(h))
    .map(({ h, n }) => ({ n, q: `${h.name.split(" — ")[0]}, ${h.address}, North Vancouver, BC` }));
  const out: { from: number; to: number; url: string }[] = [];
  for (let i = 0; i < pts.length - 1; i += MAX_STOPS_PER_LINK - 1) {
    const part = pts.slice(i, i + MAX_STOPS_PER_LINK);
    const a = part[0], z = part[part.length - 1];
    const q = new URLSearchParams({ api: "1", origin: a.q, destination: z.q, travelmode: "walking" });
    if (part.length > 2) q.set("waypoints", part.slice(1, -1).map((p) => p.q).join("|"));
    out.push({ from: a.n, to: z.n, url: `https://www.google.com/maps/dir/?${q.toString()}` });
  }
  return out;
}

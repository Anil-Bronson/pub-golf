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

/** Google Maps walking directions through every pinned stop, in order. */
export function routeUrl(holes: Hole[]): string | null {
  // Bar name + address so Google labels each stop by name (not raw coordinates).
  const pts = holes
    .filter((h) => coordsFor(h))
    .map((h) => `${h.name.split(" — ")[0]}, ${h.address}, North Vancouver, BC`);
  if (pts.length < 2) return null;
  const q = new URLSearchParams({ api: "1", origin: pts[0], destination: pts[pts.length - 1], travelmode: "walking" });
  if (pts.length > 2) q.set("waypoints", pts.slice(1, -1).join("|"));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

import { describe, expect, it } from "vitest";
import { coordsFor, normAddress, routeLinks } from "./places";
import { seedConfig } from "./seed";

describe("route map", () => {
  const holes = seedConfig().holes;
  it("pins every planned bar except the TBD opener", () => {
    expect(holes.filter((h) => coordsFor(h)).length).toBe(holes.length - 1);
    expect(coordsFor(holes[0])).toBeNull();
  });
  it("prefers a host-looked-up pin and normalises addresses", () => {
    expect(coordsFor({ ...holes[0], lat: 1, lng: 2 })).toEqual([1, 2]);
    expect(normAddress("  226  Esplanade E. ")).toBe("226 esplanade e");
  });
  it("walking links cover every stop in order, max 3 in between (phone browser limit)", () => {
    const links = routeLinks(holes);
    expect(links.map((l) => [l.from, l.to])).toEqual([[2, 6], [6, 8]]);
    const u = links.map((l) => new URL(l.url).searchParams);
    expect(u[0].get("origin")).toContain("Streetcar Brewing");
    expect(u[1].get("origin")).toBe(u[0].get("destination"));
    expect(u[1].get("destination")).toContain("Tap & Barrel Shipyards, 8 Lonsdale Ave");
    for (const q of u) expect((q.get("waypoints") ?? "").split("|").length).toBeLessThanOrEqual(3);
    expect(routeLinks(holes.slice(0, 2))).toEqual([]);
  });
});

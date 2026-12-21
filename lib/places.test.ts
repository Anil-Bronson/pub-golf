import { describe, expect, it } from "vitest";
import { coordsFor, nextWalk, normAddress, parseWalk, routeLinks, walkPoints } from "./places";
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
  it("walk skips same-building stops and ties each street line to its pins", () => {
    const pts = walkPoints(holes);
    expect(pts).toHaveLength(6); // 7 pinned bars, Copperpenny + Shaketown share a building
    const two = pts.slice(0, 2);
    const reply = { routes: [{ legs: [{ steps: [{ geometry: { coordinates: [[-123.07, 49.31]] } }] }] }] };
    expect(parseWalk(reply, two)).toEqual([[two[0], [49.31, -123.07], two[1]]]);
    expect(parseWalk(reply, pts)).toBeNull();
    expect(parseWalk({ code: "NoRoute" }, two)).toBeNull();
  });
  it("finds the walk to the next bar", () => {
    const at = (id: string | null) => nextWalk(holes, id);
    expect(at(null)).toBeNull();
    expect(at("h8")).toBeNull(); // last stop
    expect(at("h1")).toEqual({ now: 0, next: 1, leg: null }); // opener has no address yet
    expect(at("h2")?.leg).toBe(0);
    expect(at("h5")?.leg).toBe(3);
    expect(at("h6")).toEqual({ now: 5, next: 6, leg: null }); // same building
    expect(at("h7")?.leg).toBe(4);
  });
});

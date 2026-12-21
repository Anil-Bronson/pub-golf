import { describe, expect, it } from "vitest";
import { coordsFor, normAddress, routeUrl } from "./places";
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
  it("walking route goes through the stops in order by name", () => {
    const u = new URL(routeUrl(holes)!);
    expect(u.searchParams.get("origin")).toContain("Streetcar Brewing");
    expect(u.searchParams.get("destination")).toContain("Tap & Barrel Shipyards, 8 Lonsdale Ave");
    expect(u.searchParams.get("waypoints")!.split("|")).toHaveLength(5);
    expect(u.searchParams.get("travelmode")).toBe("walking");
  });
});

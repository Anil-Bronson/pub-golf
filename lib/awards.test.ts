import { describe, expect, it } from "vitest";
import { computeAwards, feedEvents } from "./awards";
import { Cells, cellKey, emptyCell } from "./game";
import { HAZARD_DECK, pickHazard } from "./hazards";
import { seedConfig } from "./seed";

const c = seedConfig();
const cells: Cells = {
  [cellKey("nora", "h2")]: { ...emptyCell(), sips: 1, t: 10 },
  [cellKey("kate", "h2")]: { ...emptyCell(), sips: 9, pen: { spill: 2 }, t: 20 },
  [cellKey("kate", "h3")]: { ...emptyCell(), sips: 4, mull: true, t: 30 },
};

describe("feed", () => {
  it("lists spills, aces, mulligans and slow holes newest first", () => {
    const f = feedEvents(c, cells);
    expect(f[0].text).toContain("mulligan");
    expect(f.map((e) => e.emoji)).toEqual(expect.arrayContaining(["💦", "🎯", "🎂", "🐢"]));
    expect(f.find((e) => e.emoji === "💦")!.text).toContain("×2");
  });
  it("is empty with no scores", () => expect(feedEvents(c, {})).toEqual([]));
});

describe("awards", () => {
  const a = Object.fromEntries(computeAwards(c, cells).map((x) => [x.id, x]));
  it("gives butterfingers and slowest sipper to Kate", () => {
    expect(a.spill.winners).toEqual(["Kate"]);
    expect(a.slow.winners).toEqual(["Kate"]);
    expect(a.mull).toBeUndefined(); // one mulligan is the normal allowance, not an award
  });
  it("skips awards nobody earned", () => {
    expect(a.pee).toBeUndefined();
    expect(a.hazard).toBeUndefined();
  });
  it("sharpshooter counts under-par holes", () => expect(a.sharp.winners).toEqual(["Nora"]));
});

describe("hazard deck", () => {
  it("never repeats a card for a team until the deck runs out", () => {
    const draws: Record<string, string> = {};
    for (const h of c.holes) draws[`t1:${h.id}`] = pickHazard(c, draws, "t1", Math.random);
    expect(new Set(Object.values(draws)).size).toBe(c.holes.length);
    expect(Object.values(draws).every((d) => HAZARD_DECK.includes(d))).toBe(true);
  });
});

import { winnerText } from "./awards";
describe("winnerText", () => {
  it("trims long ties", () => {
    expect(winnerText(["A", "B"])).toBe("A & B");
    expect(winnerText(["A", "B", "C", "D", "E"])).toBe("A, B, C & 2 more");
  });
});

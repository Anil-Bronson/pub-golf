import { describe, expect, it } from "vitest";
import {
  Cells, cellKey, currentPicker, drawCaptains, emptyCell, holeScore, makeTeams,
  mulligansUsed, randomFill, snakeOrder, teamStandings, undrafted,
} from "./game";
import { seedConfig } from "./seed";

const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };
const rng = seq([0.13, 0.77, 0.42, 0.91, 0.05, 0.6, 0.33, 0.88]);

describe("scoring", () => {
  const hole = seedConfig().holes[1]; // par 4
  it("sips + penalties − bonuses", () => {
    expect(holeScore({ sips: 3, pen: { spill: 1, pee: 1 }, bon: { bday: 1 }, mull: false }, hole)).toBe(3 + 1 + 2 - 2);
  });
  it("mulligan resets to par", () => {
    expect(holeScore({ sips: 9, pen: { puke: 1 }, bon: {}, mull: true }, hole)).toBe(4);
  });
  it("team average ignores members who haven't played", () => {
    let c = seedConfig();
    c = makeTeams(c, ["anil-bronson"], rng);
    c.players[1].teamId = "t1";
    const cells: Cells = { [cellKey("anil-bronson", "h2")]: { ...emptyCell(), sips: 6 } };
    const [s] = teamStandings(c, cells);
    expect(s.playing).toBe(1);
    expect(s.avgToPar).toBe(2);
  });
  it("counts mulligans per player", () => {
    const c = seedConfig();
    const cells: Cells = { [cellKey("nora", "h2")]: { ...emptyCell(), mull: true } };
    expect(mulligansUsed(c, cells, "nora")).toBe(1);
    expect(mulligansUsed(c, cells, "nora", "h2")).toBe(0);
  });
});

describe("teams", () => {
  it("birthday player is always a captain", () => {
    for (let i = 0; i < 20; i++) {
      const caps = drawCaptains(seedConfig().players, 6, Math.random);
      expect(caps[0]).toBe("anil-bronson");
      expect(new Set(caps).size).toBe(6);
    }
  });
  it("only draws captains who are here", () => {
    const players = seedConfig().players.map((p, i) => ({ ...p, here: i < 3 }));
    expect(drawCaptains(players, 6, Math.random)).toHaveLength(3);
  });
  it("snake order", () => {
    expect(snakeOrder(["a", "b", "c"], 7)).toEqual(["a", "b", "c", "c", "b", "a", "a"]);
  });
  it("random fill keeps sizes within 1 and assigns everyone", () => {
    let c = seedConfig();
    c = makeTeams(c, drawCaptains(c.players, 6, Math.random), Math.random);
    c = randomFill(c, Math.random);
    expect(undrafted(c)).toHaveLength(0);
    const sizes = c.teams.map((t) => c.players.filter((p) => p.teamId === t.id).length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
  it("draft picker follows snake order until everyone is picked", () => {
    let c = seedConfig();
    const caps = drawCaptains(c.players, 4, Math.random);
    c = makeTeams(c, caps, Math.random);
    c = { ...c, phase: "draft", draftOrder: snakeOrder(caps, undrafted(c).length) };
    expect(currentPicker(c)).toBe(caps[0]);
    const teamOf = (cid: string) => c.teams.find((t) => t.captainId === cid)!.id;
    let guard = 0;
    while (currentPicker(c) && guard++ < 100) {
      const picker = currentPicker(c)!;
      const next = undrafted(c)[0];
      c = { ...c, picks: [...c.picks, next.id], players: c.players.map((p) => (p.id === next.id ? { ...p, teamId: teamOf(picker) } : p)) };
    }
    expect(undrafted(c)).toHaveLength(0);
    expect(guard).toBe(c.players.length - c.teams.length); // everyone but the captains
  });
});

import { answerMatches, mulliganAllowance } from "./game";
describe("gate", () => {
  it("matches answers loosely", () => {
    expect(answerMatches("  Toronto! ", ["toronto", "TO"])).toBe(true);
    expect(answerMatches("t.o.", ["toronto", "TO"])).toBe(true);
    expect(answerMatches("vancouver", ["toronto"])).toBe(false);
    expect(answerMatches("", ["x"])).toBe(false);
  });
  it("first-try bonus adds a mulligan", () => {
    const p = seedConfig().players[1];
    expect(mulliganAllowance(p)).toBe(1);
    expect(mulliganAllowance(p, { tries: 1, solved: true, bonus: true })).toBe(2);
  });
});

import { bonusUsedElsewhere } from "./game";
describe("once-only bonus", () => {
  it("detects the outfit bonus on another hole only", () => {
    const c = seedConfig();
    const cells: Cells = { [cellKey("nora", "h2")]: { ...emptyCell(), sips: 3, bon: { outfit: 1 } } };
    expect(bonusUsedElsewhere(c, cells, "nora", "h3", "outfit")).toBe(true);
    expect(bonusUsedElsewhere(c, cells, "nora", "h2", "outfit")).toBe(false);
    expect(bonusUsedElsewhere(c, cells, "kate", "h3", "outfit")).toBe(false);
  });
});

import { checkTeamName } from "./game";
describe("team names", () => {
  const c = makeTeams(seedConfig(), ["anil-bronson", "nora"], () => 0);
  it("trims, collapses spaces and caps length", () => {
    expect(checkTeamName(c, "t2", "  Big   Sippers  ")).toEqual({ name: "Big Sippers" });
    expect((checkTeamName(c, "t2", "x".repeat(50)) as { name: string }).name).toHaveLength(30);
  });
  it("rejects empty, unknown team, and another team's name", () => {
    expect(checkTeamName(c, "t2", "   ")).toHaveProperty("error");
    expect(checkTeamName(c, "t9", "Hi")).toHaveProperty("error");
    expect(checkTeamName(c, "t2", c.teams[0].name.toUpperCase())).toHaveProperty("error");
    expect(checkTeamName(c, "t1", c.teams[0].name)).toEqual({ name: c.teams[0].name });
  });
});

import { searchPlayers, typoDistance } from "./game";

describe("drunk typos", () => {
  it("forgives one typo on longer answers only", () => {
    expect(answerMatches("testvile", ["Testville"])).toBe(true);
    expect(answerMatches("tsetville", ["Testville"])).toBe(true);
    expect(answerMatches("tesvile", ["Testville"])).toBe(false);
    expect(answerMatches("ty", ["tv"])).toBe(false);
    expect(typoDistance("kate", "kaet")).toBe(1);
  });
  it("name search finds close names", () => {
    const ps = [{ name: "Kate" }, { name: "Savannah Bacchus" }, { name: "Linda" }];
    expect(searchPlayers(ps, "sav").list.map((p) => p.name)).toEqual(["Savannah Bacchus"]);
    const r = searchPlayers(ps, "kaet");
    expect(r.fuzzy).toBe(true);
    expect(r.list[0].name).toBe("Kate");
    expect(searchPlayers(ps, "bachus").list[0].name).toBe("Savannah Bacchus");
    expect(searchPlayers(ps, "zzzzzz").list).toEqual([]);
  });
});

import { gateEnabled, isMultipleChoice } from "./game";
describe("multiple choice gate", () => {
  const g = { question: "q", answers: [], hint: "", choices: ["a", "b", "c", "All of the above"], correct: 3 };
  it("is enabled with 2+ options and a valid right answer", () => {
    expect(isMultipleChoice(g)).toBe(true);
    expect(gateEnabled(g)).toBe(true);
    expect(gateEnabled({ ...g, correct: 9 })).toBe(false);
    expect(gateEnabled({ ...g, choices: ["a"], correct: 0 })).toBe(false);
    expect(gateEnabled({ question: "", answers: [], hint: "" })).toBe(false);
  });
});

import { holeScore as hs, playerTotals as pt, startHole } from "./game";
describe("DNF, early penalties and opening hole", () => {
  const cfg = seedConfig();
  cfg.teams = [{ id: "t1", name: "T", captainId: "kate" }];
  cfg.players = cfg.players.map((p) => (["kate", "lucy"].includes(p.id) ? { ...p, teamId: "t1" } : p));
  const cell = (sips: number, pen: Record<string, number> = {}) => ({ sips, pen, bon: {}, mull: false });
  const opener = cfg.holes[0]; // par 6
  it("DNF is never better than par + 3, and can be worse", () => {
    expect(hs(cell(1, { dnf: 1 }), opener)).toBe(9);
    expect(hs(cell(0, { dnf: 1 }), opener)).toBe(9);
    expect(hs(cell(8, { dnf: 1 }), opener)).toBe(11);
    expect(hs(cell(1, { dnf: 1, puke: 1 }), opener)).toBe(14);
  });
  it("counts penalties before the first sip, without par", () => {
    const k = pt(cfg, { "kate:h1": cell(0, { pee: 1 }) }).find((x) => x.player.id === "kate")!;
    expect([k.strokes, k.toPar, k.thru, k.started]).toEqual([2, 2, 0, true]);
  });
  it("opens on the current hole, never back on one somebody missed", () => {
    const cells = { "kate:h1": cell(6), "lucy:h1": cell(6), "kate:h2": cell(4), "kate:h3": cell(4) };
    expect(startHole(cfg, {}, "t1", null)).toBe(0);
    expect(startHole(cfg, cells, "t1", null)).toBe(2); // lucy still needs hole 3
    expect(startHole(cfg, cells, "t1", "h1")).toBe(2); // host forgot to move the banner
    expect(startHole(cfg, cells, "t1", "h4")).toBe(3);
    const left = { ...cfg, players: cfg.players.map((p) => (p.id === "lucy" ? { ...p, here: false } : p)) };
    expect(startHole(left, cells, "t1", null)).toBe(3);
    expect(startHole(left, { "kate:h8": cell(1) }, "t1", "h8")).toBe(7);
  });
});

import { currentPicker as cp, makeTeams as mt, rankOf, withCheckins } from "./game";
describe("check-ins", () => {
  const none = seedConfig();
  const ids = (c: typeof none) => c.players.filter((p) => p.here).map((p) => p.id);
  it("only people who checked in are here, plus the birthday captain", () => {
    expect(ids(withCheckins(none, {}))).toEqual(["anil-bronson"]);
    expect(ids(withCheckins(none, { kate: "1", lucy: 1, sally: "0" })).sort()).toEqual(["anil-bronson", "kate", "lucy"]);
  });
  it("people on a team count as here unless marked away", () => {
    const c = { ...none, players: none.players.map((p) => (["kate", "lucy"].includes(p.id) ? { ...p, teamId: "t1" } : p)) };
    expect(ids(withCheckins(c, { lucy: "0" })).sort()).toEqual(["anil-bronson", "kate"]);
  });
  it("the draft never runs out of turns when people check in late", () => {
    const c = { ...mt(withCheckins(none, { kate: "1", lucy: "1" }), ["anil-bronson", "kate"], () => 0), phase: "draft" as const, draftOrder: [] };
    expect(cp(c)).toBe("anil-bronson");
    expect(cp({ ...c, picks: Array(9).fill("x") })).toBe("kate"); // snake: A K K A A K K A A K
  });
  it("ranks ties together and skips people without a score", () => {
    const cell = (sips: number) => ({ sips, pen: {}, bon: {}, mull: false });
    const totals = pt(none, { "kate:h1": cell(5), "lucy:h1": cell(5), "sally:h1": cell(7) });
    expect(rankOf(totals, "lucy")).toEqual({ rank: 1, of: 3 });
    expect(rankOf(totals, "sally")).toEqual({ rank: 3, of: 3 });
    expect(rankOf(totals, "nora")).toBeNull();
  });
});

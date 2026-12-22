import "server-only";
import { Redis } from "@upstash/redis";
import { EMPTY_BROADCAST, withCheckins } from "./game";
import type { Broadcast, Cell, Cells, Config, Entries, Entry, HazardDraws } from "./game";
import { seedConfig } from "./seed";

// Vercel's Upstash integration sets KV_REST_API_*; a direct Upstash setup sets UPSTASH_REDIS_REST_*.
// The Storage "connect" dialog can add a custom prefix (e.g. PUBGOLF_KV_REST_API_URL).
// Find the URL first, then take the token with the SAME prefix so they belong to one database.
function findRedisEnv(): { url?: string; token?: string } {
  const pairs = [
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
  ];
  for (const [urlSuffix, tokenSuffix] of pairs) {
    for (const key of Object.keys(process.env).sort()) {
      if (key !== urlSuffix && !key.endsWith(`_${urlSuffix}`)) continue;
      const prefix = key.slice(0, key.length - urlSuffix.length);
      const url = process.env[key];
      const token = process.env[`${prefix}${tokenSuffix}`];
      if (url && token) return { url, token };
    }
  }
  return {};
}
const { url, token } = findRedisEnv();
const redis = url && token ? new Redis({ url, token }) : null;

const CONFIG_KEY = "pg:config";
// Team names live in their own hash so captains renaming at the same time can't overwrite
// each other (or a host change) the way a read-modify-write of the whole config could.
const TEAMNAMES_KEY = "pg:teamnames";
const BROADCAST_KEY = "pg:broadcast";
const HAZARDS_KEY = "pg:hazards";
const CELLS_KEY = "pg:cells";
const ENTRIES_KEY = "pg:entries";
const GATE_KEY = "pg:gate";
// Every entry-question guess, host-only (never in /api/state, or a solver's pick would reveal the answer).
const GUESSES_KEY = "pg:guesses";

// Walking line for the map, looked up once per course layout (`key` = the stops' coordinates).
const WALK_KEY = "pg:walk";
export type Walk = { key: string; legs: [number, number][][] };
let memWalk: Walk | null = null;
export async function getWalk(): Promise<Walk | null> {
  return redis ? await redis.get<Walk>(WALK_KEY) : memWalk;
}
export async function saveWalk(w: Walk): Promise<void> {
  if (redis) await redis.set(WALK_KEY, w);
  else memWalk = w;
}

/** One guess at the entry question: who, what they picked/typed, right or not, when, and which question. */
export type Guess = { p: string; a: string; ok: boolean; t: number; q: string };

/** The secret question. Answers never leave the server. */
import type { Gate } from "./game";
export type { Gate } from "./game";
export { gateEnabled, isMultipleChoice } from "./game";
const DEFAULT_GATE: Gate = { question: "", answers: [], hint: "" };

// In-memory fallback for local development.
const mem = globalThis as unknown as { __pg?: { config: Config | null; cells: Cells; entries: Entries; gate: Gate | null; teamNames: Record<string, string>; broadcast: Broadcast | null; hazards: HazardDraws; guesses: Guess[] } };
mem.__pg ??= { config: null, cells: {}, entries: {}, gate: null, teamNames: {}, broadcast: null, hazards: {}, guesses: [] };
mem.__pg.guesses ??= [];
mem.__pg.teamNames ??= {};
mem.__pg.hazards ??= {};
mem.__pg.broadcast ??= null;

export const usingRedis = !!redis;
/** Which storage env vars exist (names only, never values) — for diagnosing deploys. */
export const storageInfo = {
  mode: redis ? "redis" : "memory",
  env: Object.keys(process.env).filter((k) => /KV|REDIS|UPSTASH/i.test(k)),
  vercelEnv: process.env.VERCEL_ENV ?? "local",
};

async function getBaseConfig(): Promise<Config> {
  if (redis) {
    const c = await redis.get<Config>(CONFIG_KEY);
    if (c) return c;
    const fresh = seedConfig();
    await redis.set(CONFIG_KEY, fresh);
    return fresh;
  }
  return (mem.__pg!.config ??= seedConfig());
}

async function getTeamNames(): Promise<Record<string, string>> {
  if (redis) return (await redis.hgetall<Record<string, string>>(TEAMNAMES_KEY)) ?? {};
  return mem.__pg!.teamNames;
}

// Check-ins, one field per player, so 30 people tapping at once can't overwrite each other.
const HERE_KEY = "pg:here";
const memHere = globalThis as unknown as { __pgHere?: Record<string, string> };
memHere.__pgHere ??= {};
async function getCheckins(): Promise<Record<string, string | number>> {
  if (redis) return (await redis.hgetall<Record<string, string | number>>(HERE_KEY)) ?? {};
  return memHere.__pgHere!;
}
/** true = here, false = away, null = forget the mark. */
export async function setCheckin(playerId: string, here: boolean | null): Promise<void> {
  if (redis) {
    if (here === null) await redis.hdel(HERE_KEY, playerId);
    else await redis.hset(HERE_KEY, { [playerId]: here ? "1" : "0" });
  } else if (here === null) delete memHere.__pgHere![playerId];
  else memHere.__pgHere![playerId] = here ? "1" : "0";
}
export async function clearCheckins(): Promise<void> {
  if (redis) await redis.del(HERE_KEY);
  else memHere.__pgHere = {};
}

/** Config with captain-chosen team names and check-ins applied. */
export async function getConfig(): Promise<Config> {
  const [c, names, marks] = await Promise.all([getBaseConfig(), getTeamNames(), getCheckins()]);
  return { ...withCheckins(c, marks), teams: c.teams.map((t) => (names[t.id] ? { ...t, name: names[t.id] } : t)) };
}

export async function setTeamName(teamId: string, name: string): Promise<void> {
  if (redis) await redis.hset(TEAMNAMES_KEY, { [teamId]: name });
  else mem.__pg!.teamNames[teamId] = name;
}

export async function clearTeamNames(): Promise<void> {
  if (redis) await redis.del(TEAMNAMES_KEY);
  else mem.__pg!.teamNames = {};
}

export async function saveConfig(c: Config): Promise<void> {
  if (redis) await redis.set(CONFIG_KEY, c);
  else mem.__pg!.config = c;
}

export async function getCells(): Promise<Cells> {
  if (redis) return ((await redis.hgetall<Record<string, Cell>>(CELLS_KEY)) ?? {}) as Cells;
  return mem.__pg!.cells;
}

/** Per-cell write so captains scoring at the same time never overwrite each other. */
export async function setCell(key: string, cell: Cell | null): Promise<void> {
  if (redis) {
    if (cell) await redis.hset(CELLS_KEY, { [key]: cell });
    else await redis.hdel(CELLS_KEY, key);
    return;
  }
  if (cell) mem.__pg!.cells[key] = cell;
  else delete mem.__pg!.cells[key];
}

export async function clearCells(): Promise<void> {
  if (redis) await redis.del(CELLS_KEY);
  else mem.__pg!.cells = {};
}

export async function getEntries(): Promise<Entries> {
  if (redis) return ((await redis.hgetall<Record<string, Entry>>(ENTRIES_KEY)) ?? {}) as Entries;
  return mem.__pg!.entries;
}

export async function setEntry(playerId: string, e: Entry): Promise<void> {
  if (redis) await redis.hset(ENTRIES_KEY, { [playerId]: e });
  else mem.__pg!.entries[playerId] = e;
}

export async function clearEntries(): Promise<void> {
  if (redis) await redis.del(ENTRIES_KEY);
  else mem.__pg!.entries = {};
}

export async function getGate(): Promise<Gate> {
  if (redis) return (await redis.get<Gate>(GATE_KEY)) ?? DEFAULT_GATE;
  return mem.__pg!.gate ?? DEFAULT_GATE;
}

export async function saveGate(g: Gate): Promise<void> {
  if (redis) await redis.set(GATE_KEY, g);
  else mem.__pg!.gate = g;
}

export async function getBroadcast(): Promise<Broadcast> {
  if (redis) return (await redis.get<Broadcast>(BROADCAST_KEY)) ?? EMPTY_BROADCAST;
  return mem.__pg!.broadcast ?? EMPTY_BROADCAST;
}

export async function saveBroadcast(b: Broadcast): Promise<void> {
  if (redis) await redis.set(BROADCAST_KEY, b);
  else mem.__pg!.broadcast = b;
}

export async function getHazardDraws(): Promise<HazardDraws> {
  if (redis) return ((await redis.hgetall<Record<string, string>>(HAZARDS_KEY)) ?? {}) as HazardDraws;
  return mem.__pg!.hazards;
}

/** Record a draw only if this team hasn't drawn for this hole yet. Returns the card that stuck. */
export async function drawHazardOnce(key: string, card: string): Promise<string> {
  if (redis) {
    const won = await redis.hsetnx(HAZARDS_KEY, key, card);
    if (won) return card;
    return (await redis.hget<string>(HAZARDS_KEY, key)) ?? card;
  }
  return (mem.__pg!.hazards[key] ??= card);
}

export async function clearHazardDraw(key: string | null): Promise<void> {
  if (redis) {
    if (key) await redis.hdel(HAZARDS_KEY, key);
    else await redis.del(HAZARDS_KEY);
    return;
  }
  if (key) delete mem.__pg!.hazards[key];
  else mem.__pg!.hazards = {};
}

export async function addGuess(g: Guess): Promise<void> {
  if (redis) await redis.rpush(GUESSES_KEY, g);
  else mem.__pg!.guesses.push(g);
}

export async function getGuesses(): Promise<Guess[]> {
  if (redis) return (await redis.lrange<Guess>(GUESSES_KEY, 0, -1)) ?? [];
  return mem.__pg!.guesses;
}

export async function clearGuesses(): Promise<void> {
  if (redis) await redis.del(GUESSES_KEY);
  else mem.__pg!.guesses = [];
}

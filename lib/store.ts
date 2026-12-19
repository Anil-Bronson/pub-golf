import "server-only";
import { Redis } from "@upstash/redis";
import type { Cell, Cells, Config, Entries, Entry } from "./game";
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
const CELLS_KEY = "pg:cells";
const ENTRIES_KEY = "pg:entries";
const GATE_KEY = "pg:gate";

/** The secret question. Answers never leave the server. */
export type Gate = { question: string; answers: string[]; hint: string };
const DEFAULT_GATE: Gate = { question: "", answers: [], hint: "" };

// In-memory fallback for local development.
const mem = globalThis as unknown as { __pg?: { config: Config | null; cells: Cells; entries: Entries; gate: Gate | null; teamNames: Record<string, string> } };
mem.__pg ??= { config: null, cells: {}, entries: {}, gate: null, teamNames: {} };
mem.__pg.teamNames ??= {};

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

/** Config with captain-chosen team names applied. */
export async function getConfig(): Promise<Config> {
  const [c, names] = await Promise.all([getBaseConfig(), getTeamNames()]);
  return { ...c, teams: c.teams.map((t) => (names[t.id] ? { ...t, name: names[t.id] } : t)) };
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

import "server-only";
import { Redis } from "@upstash/redis";
import type { Cell, Cells, Config, Entries, Entry } from "./game";
import { seedConfig } from "./seed";

// Vercel's Upstash integration sets KV_REST_API_*; a direct Upstash setup sets UPSTASH_REDIS_REST_*.
// The Storage "connect" dialog can add a custom prefix (e.g. PUBGOLF_KV_REST_API_URL), so match by suffix.
const findEnv = (suffixes: string[]) => {
  for (const suf of suffixes) {
    const key = Object.keys(process.env).find((k) => k === suf || k.endsWith(`_${suf}`));
    if (key && process.env[key]) return process.env[key];
  }
  return undefined;
};
const url = findEnv(["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]);
const token = findEnv(["KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN"]);
const redis = url && token ? new Redis({ url, token }) : null;

const CONFIG_KEY = "pg:config";
const CELLS_KEY = "pg:cells";
const ENTRIES_KEY = "pg:entries";
const GATE_KEY = "pg:gate";

/** The secret question. Answers never leave the server. */
export type Gate = { question: string; answers: string[]; hint: string };
const DEFAULT_GATE: Gate = { question: "", answers: [], hint: "" };

// In-memory fallback for local development.
const mem = globalThis as unknown as { __pg?: { config: Config | null; cells: Cells; entries: Entries; gate: Gate | null } };
mem.__pg ??= { config: null, cells: {}, entries: {}, gate: null };

export const usingRedis = !!redis;
/** Which storage env vars exist (names only, never values) — for diagnosing deploys. */
export const storageInfo = {
  mode: redis ? "redis" : "memory",
  env: Object.keys(process.env).filter((k) => /KV|REDIS|UPSTASH/i.test(k)),
  vercelEnv: process.env.VERCEL_ENV ?? "local",
};

export async function getConfig(): Promise<Config> {
  if (redis) {
    const c = await redis.get<Config>(CONFIG_KEY);
    if (c) return c;
    const fresh = seedConfig();
    await redis.set(CONFIG_KEY, fresh);
    return fresh;
  }
  return (mem.__pg!.config ??= seedConfig());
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

"use client";
import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Broadcast, Cell, Cells, Config, Entries, HazardDraws } from "@/lib/game";

export type Question = { text: string; hint: string; enabled: boolean; choices: string[] };
export type State = {
  config: Config;
  cells: Cells;
  entries: Entries;
  question: Question;
  broadcast: Broadcast;
  hazards: HazardDraws;
};

const POLL_MS = 4000;
// The server caches state for up to 2s per instance, so a poll can return data from
// before our own write. Keep confirmed local writes on top for a while after they land.
const RECENT_MS = 6000;

/** Local edits: a Cell, or null for "deleted". */
export type PendingCells = Record<string, Cell | null>;
type Recent = Record<string, { cell: Cell | null; until: number }>;

const EMPTY: Cell = { sips: 0, pen: {}, bon: {}, mull: false };

/** Polls the shared game state. Local edits (pending, then recently saved) win over polled data. */
function useGameSource() {
  const [state, setState] = useState<State | null>(null);
  const [offline, setOffline] = useState(false);
  const pending = useRef<PendingCells>({});
  const recent = useRef<Recent>({});
  const configHold = useRef<{ config: Config; until: number } | null>(null);
  const bcastHold = useRef<{ broadcast: Broadcast; until: number } | null>(null);

  const overlay = useCallback((cells: Cells): Cells => {
    const now = Date.now();
    const out = { ...cells };
    for (const [k, r] of Object.entries(recent.current)) {
      if (r.until < now) delete recent.current[k];
      else out[k] = r.cell ?? EMPTY;
    }
    for (const [k, c] of Object.entries(pending.current)) out[k] = c ?? EMPTY;
    return out;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const s = (await r.json()) as State;
      const hold = configHold.current;
      const config = hold && hold.until > Date.now() ? hold.config : s.config;
      const bh = bcastHold.current;
      const broadcast = bh && bh.until > Date.now() ? bh.broadcast : s.broadcast;
      setState({ ...s, config, broadcast, cells: overlay(s.cells) });
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [overlay]);

  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  /** Apply a config the server just returned, and keep it over (possibly stale) polls briefly. */
  const setConfig = useCallback((config: Config) => {
    configHold.current = { config, until: Date.now() + RECENT_MS };
    setState((s) => (s ? { ...s, config } : s));
  }, []);

  /** Same for the broadcast, so the host's own screen doesn't flick back to the previous bar. */
  const setBroadcast = useCallback((broadcast: Broadcast) => {
    bcastHold.current = { broadcast, until: Date.now() + RECENT_MS };
    setState((s) => (s ? { ...s, broadcast } : s));
  }, []);

  /** Mark a write as confirmed by the server so stale polls don't revert it. */
  const confirm = useCallback((key: string, cell: Cell | null) => {
    recent.current[key] = { cell, until: Date.now() + RECENT_MS };
  }, []);

  return { state, offline, refresh, setState, setConfig, setBroadcast, pending, confirm };
}

type GameValue = ReturnType<typeof useGameSource>;
const GameCtx = createContext<GameValue | null>(null);

/** One poller for the whole app; every page and overlay reads the same state. */
export function GameProvider({ children }: { children: React.ReactNode }) {
  const value = useGameSource();
  return createElement(GameCtx.Provider, { value }, children);
}

export function useGame(): GameValue {
  const v = useContext(GameCtx);
  if (!v) throw new Error("useGame must be used inside <GameProvider>");
  return v;
}

export function getHostPin(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("pg-host-pin");
}

export async function hostCall(action: string, body: Record<string, unknown> = {}) {
  const r = await fetch("/api/host", {
    method: "POST",
    headers: { "content-type": "application/json", "x-host-pin": getHostPin() ?? "" },
    body: JSON.stringify({ action, ...body }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Something went wrong");
  return j as { ok: true; config?: Config };
}

export type { Cell };

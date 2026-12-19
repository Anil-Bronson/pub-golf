"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Cell, Cells, Config, Entries } from "@/lib/game";

export type Question = { text: string; hint: string; enabled: boolean };
type State = { config: Config; cells: Cells; entries: Entries; question: Question };

const POLL_MS = 4000;

/** Polls the shared game state. Local unsaved edits (pending) always win over polled data. */
export function useGame() {
  const [state, setState] = useState<State | null>(null);
  const [offline, setOffline] = useState(false);
  const pending = useRef<Cells>({});

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const s = (await r.json()) as State;
      setState({ ...s, cells: { ...s.cells, ...pending.current } });
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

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

  const setConfig = useCallback((config: Config) => setState((s) => (s ? { ...s, config } : s)), []);

  return { state, offline, refresh, setState, setConfig, pending };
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

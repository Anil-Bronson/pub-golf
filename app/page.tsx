"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BONUSES, Cell, Config, Hole, ONCE_BONUSES, PENALTIES, Player, bonusUsedElsewhere, cellKey, emptyCell, fmtToPar, holeScore, holeTotals,
  isPlayed, mulliganAllowance, mulligansUsed, startHole, teamStandings,
} from "@/lib/game";
import { getHostPin, useGame } from "@/components/useGame";
import { Masthead, Pennant } from "@/components/Brand";
import CheckIn from "@/components/CheckIn";
import Icon from "@/components/Icon";
import MyNight from "@/components/MyNight";
import { HoleCard, Plate, shortName, toneOf } from "@/components/Scorecard";
import TeamNameSheet from "@/components/TeamNameSheet";
import { HAZARD_DECK } from "@/lib/hazards";

type Undo = { key: string; prev: Cell | undefined; label: string };

export default function ScorePage() {
  const { state, offline, setState, setConfig, pending, confirm } = useGame();
  const [naming, setNaming] = useState(false);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [holeIdx, setHoleIdx] = useState<number | null>(null);
  const [undo, setUndo] = useState<Undo[]>([]);
  const [saving, setSaving] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const [storedCap, setStoredCap] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const autoPicked = useRef(false);
  useEffect(() => {
    setMe(localStorage.getItem("pg-me"));
    setIsHost(!!getHostPin());
    // Stored as {teamId, captainId} so a redraw (which reuses team ids) can't silently
    // point a captain's phone at someone else's team. Older plain-id values still load.
    const raw = localStorage.getItem("pg-team");
    try {
      const v = raw ? JSON.parse(raw) : null;
      if (v && typeof v === "object") {
        setTeamId(v.teamId ?? null);
        setStoredCap(v.captainId ?? null);
      } else setTeamId(raw);
    } catch {
      setTeamId(raw);
    }
    setReady(true);
  }, []);

  const config = state?.config;

  const chooseTeam = useCallback(
    (id: string | null) => {
      const cap = config?.teams.find((t) => t.id === id)?.captainId ?? null;
      if (id) localStorage.setItem("pg-team", JSON.stringify({ teamId: id, captainId: cap }));
      else localStorage.removeItem("pg-team");
      setTeamId(id);
      setStoredCap(cap);
      setHoleIdx(null);
      setUndo([]);
    },
    [config],
  );

  // Only captains score, and only their own team. The host (PIN unlocked on this phone) can score any team.
  // Also covers redraws and captain hand-offs: the phone follows whoever is captain now.
  useEffect(() => {
    if (!ready || !config) return;
    const mine = config.teams.find((x) => x.captainId === me)?.id ?? null;
    if (!isHost) {
      if (teamId !== mine) chooseTeam(mine);
      return;
    }
    const t = config.teams.find((x) => x.id === teamId);
    if (teamId && (!t || (storedCap && t.captainId !== storedCap))) {
      chooseTeam(null);
      return;
    }
    // Host: open on their own team once; after that, Switch must stay on the picker.
    if (!teamId && mine && !autoPicked.current) chooseTeam(mine);
    autoPicked.current = true;
  }, [ready, config, teamId, storedCap, chooseTeam, me, isHost]);

  const cells = state?.cells ?? {};
  const team = config?.teams.find((t) => t.id === teamId);
  const members = useMemo(() => {
    if (!config || !team) return [];
    return config.players
      .filter((p) => p.teamId === team.id)
      .sort((a, b) => (a.id === team.captainId ? -1 : b.id === team.captainId ? 1 : a.name.localeCompare(b.name)));
  }, [config, team]);

  // People marked Away don't hold a hole open.
  const holeDone = (h: Hole) => {
    const here = members.filter((m) => m.here);
    return here.length > 0 && here.every((m) => isPlayed(cells[cellKey(m.id, h.id)]));
  };

  // Open on the current hole once we know the team.
  useEffect(() => {
    if (holeIdx !== null || !state || !team) return;
    setHoleIdx(startHole(state.config, state.cells, team.id, state.broadcast.nowHoleId));
  }, [state, team, holeIdx]);

  // When the host moves everyone on, open scorecards follow (and come back on an undo).
  const nowId = state?.broadcast.nowHoleId;
  const lastNow = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!config || nowId === undefined) return;
    const i = config.holes.findIndex((h) => h.id === nowId);
    if (lastNow.current !== undefined && lastNow.current !== nowId && i >= 0)
      setHoleIdx(i);
    lastNow.current = nowId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowId]);

  // Keep the current hole's number visible in the row (holes 7+ start off-screen).
  useEffect(() => {
    const on = document.querySelector<HTMLElement>(".hchip.on");
    if (on?.parentElement) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2;
  }, [holeIdx]);

  const inflight = useRef<Record<string, boolean>>({});

  /** Unsent taps survive a reload, a locked phone, or the browser killing the tab. */
  const persist = useCallback(() => {
    try {
      localStorage.setItem("pg-pending", JSON.stringify(pending.current));
    } catch {}
  }, [pending]);

  const showCell = useCallback(
    (key: string, cell: Cell | null) =>
      setState((s) => (s ? { ...s, cells: { ...s.cells, [key]: cell ?? emptyCell() } } : s)),
    [setState],
  );

  /**
   * Send the LATEST local value for a cell. One request per cell at a time, so writes land in
   * order; a newer edit made mid-flight is sent right after. Network/5xx errors retry; 4xx don't.
   */
  const flush = useCallback(
    async function flush(key: string) {
      if (inflight.current[key] || !(key in pending.current)) return;
      const value = pending.current[key];
      const [playerId, holeId] = key.split(":");
      inflight.current[key] = true;
      setSaving((n) => n + 1);
      let retry = false;
      try {
        const r = await fetch("/api/score", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ playerId, holeId, cell: value }),
        });
        if (r.ok) {
          if (pending.current[key] === value) delete pending.current[key];
          persist();
          confirm(key, value);
          setError(null);
        } else if (r.status < 500) {
          const j = await r.json().catch(() => ({}));
          setError(j.error ?? "Couldn't save that score");
          if (pending.current[key] === value) {
            if (r.status === 409 && value && j.field) {
              // Strip just the rejected extra (mulligan / once-only bonus) and save the rest.
              const fixed: Cell =
                j.field === "mull" ? { ...value, mull: false } : { ...value, bon: { ...value.bon, [j.field]: 0 } };
              pending.current[key] = fixed;
              persist();
              showCell(key, fixed);
            } else {
              delete pending.current[key]; // permanent rejection (e.g. hole removed): give up
              persist();
            }
          }
        } else retry = true;
      } catch {
        retry = true;
      } finally {
        inflight.current[key] = false;
        setSaving((n) => n - 1);
      }
      if (retry) {
        clearTimeout(timers.current[key]);
        timers.current[key] = setTimeout(() => flush(key), 3000);
      } else if (key in pending.current) {
        flush(key); // a newer edit (or a 409 fix-up) is waiting
      }
    },
    [pending, confirm, showCell, persist],
  );

  const queue = useCallback(
    (key: string) => {
      clearTimeout(timers.current[key]);
      timers.current[key] = setTimeout(() => flush(key), 450);
    },
    [flush],
  );

  // Resend anything left unsent from last time this page was open.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !config) return;
    restored.current = true;
    let saved: Record<string, Cell | null> = {};
    try {
      saved = JSON.parse(localStorage.getItem("pg-pending") ?? "{}") ?? {};
    } catch {}
    for (const [key, cell] of Object.entries(saved)) {
      const [pid, hid] = key.split(":");
      if (!config.players.some((p) => p.id === pid) || !config.holes.some((h) => h.id === hid)) continue;
      pending.current[key] = cell;
      showCell(key, cell);
      queue(key);
    }
    persist();
  }, [config, pending, showCell, queue, persist]);

  const update = (p: Player, h: Hole, fn: (c: Cell) => Cell, label: string) => {
    const key = cellKey(p.id, h.id);
    // Build on the newest value even if the screen hasn't re-rendered yet (fast double taps).
    const prev = key in pending.current ? (pending.current[key] ?? undefined) : cells[key];
    const next = fn(structuredClone(prev ?? emptyCell()));
    pending.current[key] = next;
    persist();
    showCell(key, next);
    setUndo((u) => [...u.slice(-30), { key, prev, label: `${p.name.split(" ")[0]} ${label} (H${(config?.holes.findIndex((x) => x.id === h.id) ?? 0) + 1})` }]);
    queue(key);
  };

  const doUndo = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    const restored = last.prev ?? null;
    pending.current[last.key] = restored;
    persist();
    showCell(last.key, restored);
    setUndo((u) => u.slice(0, -1));
    queue(last.key);
  };

  if (!ready || !config) return <p className="muted">Loading the course…</p>;

  if (!config.teams.length)
    return (
      <>
        <Masthead />
        <CheckIn me={me} />
        <div className="stack mt-l">
          <p className="flush">Teams haven&apos;t been picked yet. Captains get drawn at the opener.</p>
          <Link className="btn big" href="/teams"><Icon name="dice" /> Watch the captain draw</Link>
          <Link className="btn big" href="/course"><Icon name="map" /> See the course</Link>
        </div>
      </>
    );

  if (!team && !isHost) return <MyNight state={state} me={me} />;

  if (!team)
    return (
      <>
        <h1>Which team are you scoring?</h1>
        <p className="sub">Only you (host) can switch teams. Captains are locked to their own.</p>
        {config.teams.map((t) => {
          const cap = config.players.find((p) => p.id === t.captainId);
          const n = config.players.filter((p) => p.teamId === t.id).length;
          return (
            <button key={t.id} className="btn big between" style={{ marginTop: 8 }} onClick={() => chooseTeam(t.id)}>
              <Pennant teamId={t.id} />
              <span className="grow">
                {t.name}
                <br /><span className="small muted">Captain {cap?.name.split(" ")[0]}, {n} players</span>
              </span>
              <Icon name="chevron" />
            </button>
          );
        })}
      </>
    );

  const hi = Math.min(holeIdx ?? 0, config.holes.length - 1);
  const hole = config.holes[hi];
  const table = teamStandings(config, cells);
  const place = table.findIndex((s) => s.team.id === team.id);
  const here = members.filter((m) => m.here);
  const scored = here.filter((m) => isPlayed(cells[cellKey(m.id, hole.id)])).length;

  return (
    <>
      <div className="teamline">
        <Pennant teamId={team.id} size={44} />
        <div className="grow">
          <div className="name">{team.name}</div>
          <div className="muted">{table[place]?.playing ? `${ordinal(place + 1)} of ${table.length}` : "Not started"}</div>
        </div>
        <Plate toPar={table[place]?.playing ? table[place].avgToPar : null} />
      </div>
      <div className="row" style={{ gap: 22 }}>
        <button className="textbtn" onClick={() => setNaming(true)}><Icon name="pencil" size={18} /> Rename</button>
        {isHost && <button className="textbtn" onClick={() => chooseTeam(null)}><Icon name="teams" size={18} /> Switch team</button>}
      </div>

      {offline && <div className="banner err mt">No signal. Scores are kept and will send when you&apos;re back online.</div>}
      {error && <div className="banner err mt">{error}</div>}

      <div className="holes" aria-label="Holes">
        {config.holes.map((h, i) => (
          <button key={h.id} aria-label={`Hole ${i + 1}${holeDone(h) ? ", scored" : ""}`} className={`hchip ${i === hi ? "on" : ""} ${holeDone(h) ? "done" : ""} ${h.id === nowId ? "here" : ""}`} onClick={() => setHoleIdx(i)}>
            {i + 1}
            <i>{holeDone(h) && <Icon name="check" size={14} />}</i>
          </button>
        ))}
      </div>

      <HoleCard n={hi + 1} hole={hole} status={hole.id === nowId ? "now" : undefined} hazard={config.hazardMode === "deck" ? undefined : hole.hazard}>
        {config.hazardMode === "deck" && (
          <HazardDraw key={hole.id} teamId={team.id} holeId={hole.id} drawn={state.hazards[`${team.id}:${hole.id}`]} onDrawn={(key, card) => setState((s) => (s ? { ...s, hazards: { ...s.hazards, [key]: card } } : s))} />
        )}
      </HoleCard>

      <div className="spread" style={{ marginTop: 18 }}>
        <span className="strong">Count their sips</span>
        <span className={scored === here.length && scored > 0 ? "under" : "muted"}>{scored} of {here.length} scored</span>
      </div>
      <div className="players">
        {members.map((p) => (
          <PlayerRow
            key={p.id}
            p={p}
            hole={hole}
            cell={cells[cellKey(p.id, hole.id)]}
            isCaptain={p.id === team.captainId}
            mullLeft={mulliganAllowance(p, state.entries[p.id]) - mulligansUsed(config, cells, p.id, hole.id)}
            total={totalFor(config, cells, p.id)}
            usedElsewhere={ONCE_BONUSES.filter((id) => bonusUsedElsewhere(config, cells, p.id, hole.id, id))}
            update={(fn, label) => update(p, hole, fn, label)}
          />
        ))}
      </div>

      <div className="mt-l">
        {hi < config.holes.length - 1 ? (
          <button className="btn big between" onClick={() => { setHoleIdx(hi + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <span>Scores for hole {hi + 2}<br /><span className="small muted">{shortName(config.holes[hi + 1].name)}</span></span>
            <Icon name="arrow" />
          </button>
        ) : (
          <Link className="btn big gold" href="/awards"><Icon name="trophy" /> Awards and podium</Link>
        )}
      </div>

      {naming && <TeamNameSheet config={config} teamId={team.id} onClose={() => setNaming(false)} onSaved={setConfig} />}

      <div className="savebar">
        <div>
          <span className="nowrap">{saving > 0 || Object.keys(pending.current).length ? "Saving…" : "Saved"}</span>
          <button onClick={doUndo} disabled={!undo.length}>
            <Icon name="undo" size={20} /> <span>Undo{undo.length ? ` ${undo[undo.length - 1].label}` : ""}</span>
          </button>
        </div>
      </div>
    </>
  );
}

const ordinal = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th");

function totalFor(config: Config, cells: Record<string, Cell>, playerId: string) {
  let s = 0, par = 0, played = 0;
  for (const h of config.holes) {
    const t = holeTotals(cells[cellKey(playerId, h.id)], h);
    s += t.strokes;
    par += t.par;
    if (t.played) played++;
  }
  return { strokes: s, toPar: s - par, played };
}

/** Slot-machine draw of this team's hazard card for the hole (one per team per hole, decided server-side). */
function HazardDraw({ teamId, holeId, drawn, onDrawn }: {
  teamId: string; holeId: string; drawn?: string; onDrawn: (key: string, card: string) => void;
}) {
  const [spin, setSpin] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const draw = async () => {
    setErr(null);
    const t = setInterval(() => setSpin(HAZARD_DECK[Math.floor(Math.random() * HAZARD_DECK.length)]), 80);
    try {
      const [r] = await Promise.all([
        fetch("/api/hazard", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ teamId, holeId }) }),
        new Promise((res) => setTimeout(res, 1800)), // let it spin
      ]);
      const j = await (r as Response).json();
      if (!(r as Response).ok) throw new Error(j.error);
      onDrawn(j.key, j.card);
    } catch (e) {
      setErr((e as Error).message || "No signal, try again");
    } finally {
      clearInterval(t);
      setSpin(null);
    }
  };
  if (spin) return <div className="muted">{spin}</div>;
  if (drawn) return <div className="pop"><b>Your hazard:</b> {drawn}</div>;
  return (
    <>
      <button className="btn gold full" onClick={draw}><Icon name="cards" /> Draw your hazard</button>
      {err && <div className="banner err mt">{err}</div>}
    </>
  );
}

function PlayerRow(props: {
  p: Player;
  hole: Hole;
  cell: Cell | undefined;
  isCaptain: boolean;
  mullLeft: number;
  total: { strokes: number; toPar: number };
  usedElsewhere: string[];
  update: (fn: (c: Cell) => Cell, label: string) => void;
}) {
  const { p, hole, cell, isCaptain, mullLeft, total, usedElsewhere, update } = props;
  const [open, setOpen] = useState(false);
  const c = cell ?? emptyCell();
  const played = isPlayed(cell);
  const score = played ? holeScore(c, hole) : null;
  const extras = [
    ...PENALTIES.filter((x) => c.pen[x.id]).map((x) => ({ id: x.id as string, n: c.pen[x.id]!, label: x.label as string })),
    ...BONUSES.filter((x) => c.bon[x.id]).map((x) => ({ id: x.id as string, n: c.bon[x.id]!, label: x.label as string })),
    ...(c.mull ? [{ id: "mull", n: 1, label: "Mulligan" }] : []),
  ];
  const first = p.name.split(" ")[0];

  return (
    <div className={`prow ${played ? "scored" : ""}`}>
      <div className="spread">
        <div className="grow">
          <div className="pname">{first}</div>
          <div className="pmeta">
            {isCaptain && <span className="cap">Captain</span>}
            {p.na && <span className="na">No alcohol</span>}
            <span>Total {total.strokes} ({fmtToPar(total.toPar)})</span>
          </div>
        </div>
        <div className="stepper">
          <button className="step" aria-label={`One sip less for ${first}`} disabled={!c.sips} onClick={() => c.sips > 0 && update((x) => ({ ...x, sips: Math.max(0, x.sips - 1) }), "−1 sip")}><Icon name="minus" size={28} /></button>
          <div className="count" aria-label={`${c.sips} sips`}>{c.sips}</div>
          <button className="step plus" aria-label={`One sip more for ${first}`} onClick={() => update((x) => ({ ...x, sips: x.sips + 1 }), "+1 sip")}><Icon name="plus" size={30} /></button>
        </div>
      </div>

      <div className="spread">
        <button className="more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? "minus" : "plus"} size={18} />
          {!open && extras.length ? (
            <span className="tags">{extras.map((x) => <span key={x.id} className="tag" title={x.label}><Icon name={x.id} size={20} />{x.n > 1 ? `×${x.n}` : ""}</span>)}</span>
          ) : (
            <span>Penalties &amp; bonuses</span>
          )}
        </button>
        {score !== null ? (
          <span className="holesum">Hole {score} <span className={toneOf(score - hole.par)}>({fmtToPar(score - hole.par)})</span></span>
        ) : (
          extras.length > 0 && <span className="muted nowrap">{fmtToPar(holeTotals(c, hole).strokes)} so far</span>
        )}
      </div>

      {open && (
        <div className="extras">
          <span className="lbl">Penalties. Tap again to add another.</span>
          <div className="chips">
            {PENALTIES.map((x) => {
              const n = c.pen[x.id] ?? 0;
              return (
                <button key={x.id} className={`chip pen ${n ? "on" : ""}`} onClick={() => update((y) => ({ ...y, pen: { ...y.pen, [x.id]: (y.pen[x.id] ?? 0) + 1 } }), `${x.label} +${x.v}`)}>
                  <Icon name={x.id} /> {x.label}{n > 1 ? ` ×${n}` : ""} <span className="v">+{x.v}</span>
                </button>
              );
            })}
          </div>
          <span className="lbl">Bonuses</span>
          <div className="chips">
            {BONUSES.map((x) => {
              const n = c.bon[x.id] ?? 0;
              return (
                <button key={x.id} className={`chip bon ${n ? "on" : ""} ${x.id === "outfit" ? "wide" : ""}`} disabled={!n && usedElsewhere.includes(x.id)} onClick={() => update((y) => ({ ...y, bon: { ...y.bon, [x.id]: n ? 0 : 1 } }), `${x.label} −${x.v}`)}>
                  <Icon name={x.id} /> {x.label} <span className="v">−{x.v}</span>
                </button>
              );
            })}
            <button
              className={`chip mull wide ${c.mull ? "on" : ""}`}
              disabled={!c.mull && mullLeft <= 0}
              onClick={() => update((y) => ({ ...y, mull: !y.mull }), c.mull ? "mulligan off" : "mulligan")}
            >
              <Icon name="mull" /> Mulligan: score par <span className="v">{c.mull ? "On" : `${Math.max(0, mullLeft)} left`}</span>
            </button>
          </div>
          {extras.length > 0 && (
            <button className="textbtn" onClick={() => update((y) => ({ ...y, pen: {}, bon: {}, mull: false }), "cleared extras")}><Icon name="x" size={18} /> Clear all of these</button>
          )}
        </div>
      )}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { Config, currentPicker, fmtToPar, playerTotals, undrafted } from "@/lib/game";
import { getHostPin, hostCall, useGame } from "@/components/useGame";
import { Pennant } from "@/components/Brand";
import CheckIn from "@/components/CheckIn";
import Icon from "@/components/Icon";
import TeamNameSheet from "@/components/TeamNameSheet";

const first = (n?: string) => n?.split(" ")[0] ?? "";

export default function Teams() {
  const { state, setConfig } = useGame();
  const [isHost, setIsHost] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [revealing, setRevealing] = useState<{ shown: number; spin: string } | null>(null);
  const lastDraw = useRef<number | null>(null);

  useEffect(() => {
    setIsHost(!!getHostPin());
    setMe(localStorage.getItem("pg-me"));
  }, []);

  const config = state?.config;

  // Slot-machine reveal whenever a new captain draw lands (once per phone per draw).
  useEffect(() => {
    if (!config || config.phase === "setup" || !config.teams.length) return;
    const seen = Number(localStorage.getItem("pg-seen-draw") ?? 0);
    if (seen >= config.drawId) {
      lastDraw.current = config.drawId;
      return;
    }
    lastDraw.current = config.drawId;
    localStorage.setItem("pg-seen-draw", String(config.drawId));
    const names = config.players.filter((p) => p.here).map((p) => p.name);
    const total = config.teams.length;
    let shown = 0;
    let ticks = 0;
    setRevealing({ shown: 0, spin: names[0] });
    const t = setInterval(() => {
      ticks++;
      if (ticks % 14 === 0) {
        shown++;
        if (shown >= total) {
          clearInterval(t);
          setRevealing(null);
          return;
        }
      }
      setRevealing({ shown, spin: names[Math.floor(Math.random() * names.length)] });
    }, 90);
    return () => {
      clearInterval(t);
      setRevealing(null); // never leave the slot card stuck if the draw changes mid-reveal
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.drawId, config?.teams.length]);

  if (!config) return <p className="muted">Loading…</p>;

  const act = async (action: string, body: Record<string, unknown> = {}) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await hostCall(action, body);
      if (r.config) setConfig(r.config);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const picker = currentPicker(config);
  const pickerTeam = config.teams.find((t) => t.captainId === picker);
  const pool = undrafted(config).sort((a, b) => a.name.localeCompare(b.name));
  const here = config.players.filter((p) => p.here).length;

  const totals = new Map(playerTotals(config, state.cells).map((t) => [t.player.id, t]));
  const toPar = (id: string) => (totals.get(id)?.started ? fmtToPar(totals.get(id)!.toPar) : "");

  return (
    <>
      <h1>Teams</h1>
      <p className="sub">{here} of {config.players.length} here, {config.teams.length || config.teamCount} teams. Anil is always a captain.</p>
      {err && <div className="banner err">{err}</div>}

      {!revealing && <div style={{ marginBottom: 12 }}><CheckIn me={me} /></div>}

      {config.phase === "setup" && (
        <div className="stack">
          <h3>Captains haven&apos;t been drawn yet</h3>
          <p className="muted flush">When Anil hits the button, everyone&apos;s phone shows the draw live.</p>
          {isHost && (
            <>
              <TeamCount config={config} busy={busy} act={act} />
              <button className="btn big gold" disabled={busy} onClick={() => act("drawCaptains")}><Icon name="dice" /> Draw captains</button>
            </>
          )}
        </div>
      )}

      {revealing && (
        <div className="paper center" style={{ marginBottom: 14 }}>
          <div className="muted">Drawing captain {revealing.shown + 1} of {config.teams.length}…</div>
          <div className="slot">{revealing.shown === 0 ? "Anil" : revealing.spin}</div>
        </div>
      )}

      {config.phase !== "setup" && (
        <>
          {config.phase === "draft" && picker && (
            <div className="banner pop" key={picker} style={{ marginBottom: 12 }}>
              <Pennant teamId={pickerTeam!.id} />
              {first(config.players.find((p) => p.id === picker)?.name)}&apos;s pick ({pickerTeam?.name})
            </div>
          )}
          {config.phase === "captains" && !revealing && (
            <div className="banner" style={{ marginBottom: 12 }}>Captains are in. Name your team on your card. {isHost ? "Then pick teams below:" : "Waiting for Anil to start the pick…"}</div>
          )}

          <div className="capgrid">
            {config.teams.map((t, i) => {
              const cap = config.players.find((p) => p.id === t.captainId);
              const members = config.players.filter((p) => p.teamId === t.id && p.id !== t.captainId);
              const hidden = revealing && i >= revealing.shown;
              return (
                <div key={t.id} className={`capcard ${t.captainId === picker ? "turn" : ""} ${hidden ? "hidden" : "pop"}`}>
                  <Pennant teamId={t.id} size={36} />
                  <div className="tname">{t.name}</div>
                  <div className="cname">
                    {hidden ? "???" : <><Icon name="crown" size={20} /><span className="grow">{first(cap?.name)}</span><span className="small muted">{toPar(t.captainId)}</span></>}
                  </div>
                  {!hidden && members.map((m) => <div key={m.id} className="member"><span>{m.name}</span><span className="muted">{toPar(m.id)}</span></div>)}
                  {!hidden && (t.captainId === me || isHost) && (
                    <button className="textbtn" onClick={() => setNaming(t.id)}><Icon name="pencil" size={18} /> Rename</button>
                  )}
                </div>
              );
            })}
          </div>

          {isHost && config.phase === "captains" && !revealing && (
            <div className="stack" style={{ marginTop: 14 }}>
              <button className="btn big primary" disabled={busy} onClick={() => act("startDraft")}>Captains pick (snake draft)</button>
              <button className="btn big" disabled={busy} onClick={() => act("randomize")}>Randomize the teams</button>
              <button className="btn ghost full" disabled={busy} onClick={() => act("drawCaptains")}>Redraw captains</button>
            </div>
          )}

          {config.phase === "draft" && (
            <>
              <h2>Still available ({pool.length})</h2>
              {isHost ? (
                <div className="pickgrid">
                  {pool.map((p) => (
                    <button key={p.id} className="pickbtn" disabled={busy} onClick={() => act("pick", { playerId: p.id })}>{p.name}</button>
                  ))}
                </div>
              ) : (
                <div className="card">{pool.map((p) => p.name).join(", ") || "Everyone's picked!"}</div>
              )}
              {isHost && (
                <div className="row" style={{ marginTop: 12 }}>
                  <button className="btn grow" disabled={busy || !config.picks.length} onClick={() => act("undoPick")}><Icon name="undo" size={20} /> Undo pick</button>
                  <button className="btn grow" disabled={busy} onClick={() => act("randomize")}>Randomize rest</button>
                </div>
              )}
            </>
          )}

          {isHost && config.phase === "play" && pool.length > 0 && (
            <>
              <h2>Just arrived ({pool.length})</h2>
              <p className="muted" style={{ marginTop: 0 }}>Tap a name to put them on the smallest team.</p>
              <div className="pickgrid">
                {pool.map((p) => (
                  <button key={p.id} className="pickbtn" disabled={busy} onClick={() => act("joinSmallest", { playerId: p.id })}><Icon name="plus" size={18} /> {p.name}</button>
                ))}
              </div>
            </>
          )}

          {naming && <TeamNameSheet config={config} teamId={naming} onClose={() => setNaming(null)} onSaved={setConfig} />}

          {config.phase === "play" && !revealing && (
            <p className="center strong mt">Teams are locked in. Captains, go to Score.</p>
          )}
          {isHost && config.phase === "play" && (
            <p className="small muted center">Move people or rename teams from the host screen (/host).</p>
          )}
        </>
      )}

      {isHost && config.phase !== "play" && !revealing && (
        <>
          <h2>Who&apos;s here ({here})</h2>
          <p className="muted" style={{ marginTop: 0 }}>Green = in the draw. People tap “I&apos;m here” themselves. Phone dead? Tap their name.</p>
          <div className="pickgrid">
            {[...config.players].filter((p) => !p.teamId && !p.birthday).sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
              <button key={p.id} className={`pickbtn ${p.here ? "on" : ""}`} aria-pressed={p.here} disabled={busy}
                onClick={() => act("setHere", { playerId: p.id, here: !p.here })}>{p.here && <Icon name="check" size={18} />}{p.name}</button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function TeamCount({ config, busy, act }: { config: Config; busy: boolean; act: (a: string, b?: Record<string, unknown>) => void }) {
  return (
    <div className="spread">
      <span>Number of teams</span>
      <div className="stepper">
        <button className="step" aria-label="Fewer teams" disabled={busy || config.teamCount <= 2} onClick={() => act("setTeamCount", { n: config.teamCount - 1 })}><Icon name="minus" size={28} /></button>
        <div className="count">{config.teamCount}</div>
        <button className="step plus" aria-label="More teams" disabled={busy || config.teamCount >= 10} onClick={() => act("setTeamCount", { n: config.teamCount + 1 })}><Icon name="plus" size={28} /></button>
      </div>
    </div>
  );
}

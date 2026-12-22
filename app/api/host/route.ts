import { NextResponse } from "next/server";
import {
  Config, Hole, LAST_CALL_MS, checkTeamName, currentPicker, drawCaptains, makeTeams, randomFill, slug, smallestTeam, snakeOrder, undrafted,
} from "@/lib/game";
import { KNOWN_SPOTS, normAddress } from "@/lib/places";
import { clearCells, clearCheckins, setCheckin, clearEntries, clearGuesses, getGuesses, clearHazardDraw, clearTeamNames, getBroadcast, saveBroadcast, getConfig, getGate, saveConfig, saveGate, setTeamName } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Best-effort OpenStreetMap lookup, biased to North Vancouver. Null if not found or slow. */
async function geocode(address: string): Promise<[number, number] | null> {
  const q = /vancouver|bc\b/i.test(address) ? address : `${address}, North Vancouver, BC`;
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "json", limit: "1", countrycodes: "ca" })}`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": "pubgolf-site/1.0" }, signal: AbortSignal.timeout(4000) });
    const j = (await r.json()) as { lat: string; lon: string }[];
    return j[0] ? [Number(j[0].lat), Number(j[0].lon)] : null;
  } catch {
    return null;
  }
}

function hostPin(): string {
  return process.env.HOST_PIN || "6767";
}

type Body = Record<string, unknown> & { action: string };

function apply(c: Config, b: Body): Config | string {
  const pid = b.playerId as string;
  const setPlayer = (fn: (p: Config["players"][number]) => Config["players"][number]) => ({
    ...c,
    players: c.players.map((p) => (p.id === pid ? fn(p) : p)),
  });

  switch (b.action) {
    case "login":
      return c;
    case "setNA":
      return setPlayer((p) => ({ ...p, na: !!b.na }));
    case "addPlayer": {
      const name = String(b.name ?? "").trim().slice(0, 40);
      if (!name) return "Name required";
      const base = slug(name) || "player";
      let id = base;
      for (let n = 2; c.players.some((p) => p.id === id); n++) id = `${base}-${n}`;
      let teamId = typeof b.teamId === "string" && c.teams.some((t) => t.id === b.teamId) ? b.teamId : null;
      // Mid-game arrivals go straight onto the smallest team so a captain can score them right away.
      if (!teamId && c.phase === "play") teamId = smallestTeam(c);
      return { ...c, players: [...c.players, { id, name, here: true, na: false, teamId }] };
    }
    case "removePlayer":
      if (c.teams.some((t) => t.captainId === pid)) return "Can't remove a captain";
      return { ...c, players: c.players.filter((p) => p.id !== pid) };
    case "setHazardMode":
      return { ...c, hazardMode: b.mode === "deck" ? "deck" : "fixed" };
    case "setTeamCount":
      return { ...c, teamCount: Math.max(2, Math.min(10, Number(b.n) || 6)) };
    case "joinSmallest": {
      const team = smallestTeam(c);
      if (!team) return "Draw captains first";
      if (c.players.find((p) => p.id === pid)?.teamId) return "Already on a team";
      return setPlayer((p) => ({ ...p, teamId: team }));
    }
    case "drawCaptains": {
      const n = c.players.filter((p) => p.here).length;
      if (n < c.teamCount) return `Only ${n} ${n === 1 ? "person is" : "people are"} here. Not enough for ${c.teamCount} teams yet.`;
      const caps = drawCaptains(c.players, c.teamCount, Math.random);
      const next = makeTeams(c, caps, Math.random);
      return { ...next, phase: "captains", drawId: c.drawId + 1, draftOrder: [], picks: [] };
    }
    case "startDraft": {
      if (!c.teams.length) return "Draw captains first";
      if (!undrafted(c).length) return "Nobody left to pick. Mark who's here first.";
      const caps = c.teams.map((t) => t.captainId);
      return { ...c, phase: "draft", draftOrder: snakeOrder(caps, undrafted(c).length + c.teams.length * 2), picks: [] };
    }
    case "pick": {
      const picker = currentPicker(c);
      if (!picker) return "Draft is over";
      const team = c.teams.find((t) => t.captainId === picker)!;
      const target = c.players.find((p) => p.id === pid);
      if (!target || target.teamId) return "Already picked";
      if (!target.here) return "They haven't checked in yet";
      const next = { ...setPlayer((p) => ({ ...p, teamId: team.id })), picks: [...c.picks, pid] };
      return undrafted(next).length ? next : { ...next, phase: "play" };
    }
    case "undoPick": {
      const last = c.picks[c.picks.length - 1];
      if (!last) return c;
      return {
        ...c,
        phase: "draft",
        picks: c.picks.slice(0, -1),
        players: c.players.map((p) => (p.id === last ? { ...p, teamId: null } : p)),
      };
    }
    case "randomize": {
      if (!c.teams.length) return "Draw captains first";
      return { ...randomFill(c, Math.random), phase: "play" };
    }
    case "startPlay":
      return { ...c, phase: "play" };
    case "assign": {
      const teamId = (b.teamId as string) || null;
      if (teamId && !c.teams.some((t) => t.id === teamId)) return "That team doesn't exist";
      if (c.teams.some((t) => t.captainId === pid)) return "Captains stay on their team";
      return setPlayer((p) => ({ ...p, teamId }));
    }
    case "makeCaptain": {
      // Hand the scorecard to someone else (dead phone, captain too far gone).
      const pl = c.players.find((p) => p.id === pid);
      if (!pl?.teamId) return "Put them on a team first";
      if (c.phase === "draft") return "Finish the draft first";
      if (c.teams.some((t) => t.captainId === pid)) return "Already a captain";
      return { ...c, teams: c.teams.map((t) => (t.id === pl.teamId ? { ...t, captainId: pid } : t)) };
    }
    case "renameTeam":
      return {
        ...c,
        teams: c.teams.map((t) => (t.id === b.teamId ? { ...t, name: String(b.name ?? t.name).slice(0, 30) } : t)),
      };
    case "resetTeams":
      return {
        ...c,
        teams: [],
        phase: "setup",
        draftOrder: [],
        picks: [],
        players: c.players.map((p) => ({ ...p, teamId: null })),
      };
    case "updateHole": {
      const h = b.hole as Hole;
      return {
        ...c,
        holes: c.holes.map((x) =>
          x.id === h.id
            ? {
                ...x,
                name: String(h.name ?? x.name).slice(0, 60),
                address: String(h.address ?? x.address).slice(0, 80),
                drink: String(h.drink ?? x.drink).slice(0, 60),
                na: String(h.na ?? x.na).slice(0, 60),
                par: Math.max(1, Math.min(12, Number(h.par) || x.par)),
                time: String(h.time ?? x.time ?? "").slice(0, 20),
                hazard: String(h.hazard ?? x.hazard ?? "").slice(0, 120),
                // A new address means a new pin (looked up before apply; undefined = no pin yet).
                ...(h.address !== undefined && String(h.address).slice(0, 80) !== x.address
                  ? { lat: typeof h.lat === "number" ? h.lat : undefined, lng: typeof h.lng === "number" ? h.lng : undefined }
                  : {}),
              }
            : x,
        ),
      };
    }
    case "addHole": {
      const n = Math.max(0, ...c.holes.map((h) => Number(h.id.slice(1)) || 0)) + 1;
      return {
        ...c,
        holes: [...c.holes, { id: `h${n}`, name: "New stop", address: "", drink: "Pint", na: "Soda", par: 4, time: "" }],
      };
    }
    case "removeHole":
      if (c.holes.length <= 1) return "Need at least one hole";
      return { ...c, holes: c.holes.filter((h) => h.id !== b.holeId) };
    case "moveHole": {
      const i = c.holes.findIndex((h) => h.id === b.holeId);
      const j = i + (b.dir === "up" ? -1 : 1);
      if (i < 0 || j < 0 || j >= c.holes.length) return c;
      const holes = [...c.holes];
      [holes[i], holes[j]] = [holes[j], holes[i]];
      return { ...c, holes };
    }
    default:
      return "Unknown action";
  }
}

export async function POST(req: Request) {
  const pin = hostPin();
  if (req.headers.get("x-host-pin") !== pin) return NextResponse.json({ error: "Wrong PIN" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body?.action) return NextResponse.json({ error: "bad request" }, { status: 400 });

  if (body.action === "setNow" || body.action === "announce" || body.action === "clearAnnouncement" || body.action === "lastCall" || body.action === "cancelLastCall") {
    const b = await getBroadcast();
    const holes = (await getConfig()).holes;
    const next =
      body.action === "setNow"
        ? { ...b, lastCall: null, nowHoleId: holes.some((h) => h.id === body.holeId) ? String(body.holeId) : null }
        : body.action === "lastCall"
          ? { ...b, lastCall: b.lastCall && b.lastCall > Date.now() ? b.lastCall : Date.now() + LAST_CALL_MS }
        : body.action === "cancelLastCall"
          ? { ...b, lastCall: null }
        : body.action === "announce"
          ? { ...b, message: String(body.message ?? "").trim().slice(0, 140), msgId: b.msgId + 1 }
          : { ...b, message: "" };
    await saveBroadcast(next);
    return NextResponse.json({ ok: true, broadcast: next });
  }
  if (body.action === "resetHazardDraw") {
    await clearHazardDraw(body.teamId && body.holeId ? `${body.teamId}:${body.holeId}` : null);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "getGate") return NextResponse.json({ ok: true, gate: await getGate() });
  if (body.action === "getGuesses") return NextResponse.json({ ok: true, guesses: await getGuesses() });
  if (body.action === "setGate") {
    const answers = String(body.answers ?? "").split(",").map((a) => a.trim()).filter(Boolean).slice(0, 20);
    // Multiple choice: drop blank options and keep the right one pointing at the same text.
    const raw = Array.isArray(body.choices) ? body.choices.slice(0, 6).map((x) => String(x ?? "").trim().slice(0, 100)) : [];
    const rightText = raw[Number(body.correct)];
    const choices = raw.filter(Boolean);
    const correct = rightText ? choices.indexOf(rightText) : -1;
    if (choices.length && (choices.length < 2 || correct < 0))
      return NextResponse.json({ error: "Multiple choice needs 2+ options and one marked right" }, { status: 400 });
    await saveGate({
      question: String(body.question ?? "").trim().slice(0, 200),
      answers,
      hint: String(body.hint ?? "").trim().slice(0, 200),
      ...(choices.length ? { choices, correct } : {}),
    });
    return NextResponse.json({ ok: true });
  }
  if (body.action === "resetEntries") {
    await Promise.all([clearEntries(), clearGuesses()]);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "setHere") {
    await setCheckin(String(body.playerId), !!body.here);
    return NextResponse.json({ ok: true, config: await getConfig() });
  }
  if (body.action === "clearCheckins") {
    await clearCheckins();
    return NextResponse.json({ ok: true, config: await getConfig() });
  }
  if (body.action === "resetScores") {
    await clearCells();
    return NextResponse.json({ ok: true });
  }
  let config = await getConfig();
  if (body.action === "renameTeam") {
    const r = checkTeamName(config, String(body.teamId), String(body.name ?? ""));
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
    await setTeamName(String(body.teamId), r.name);
    return NextResponse.json({ ok: true, config: await getConfig() });
  }
  // Typing an address for a stop drops its pin on the map: look it up on OpenStreetMap first.
  if (body.action === "updateHole") {
    const h = body.hole as Hole | undefined;
    const old = config.holes.find((x) => x.id === h?.id);
    if (h && old && h.address !== undefined) {
      const address = String(h.address).trim().slice(0, 80);
      const lookup = address && address !== old.address && !KNOWN_SPOTS[normAddress(address)];
      const c = lookup ? await geocode(address) : null;
      // The editor sends the whole hole back, old pin included, so only trust a pin we just looked up.
      body.hole = { ...h, address, lat: c?.[0], lng: c?.[1] };
      // The lookup can take seconds; re-read so changes made meanwhile aren't overwritten.
      if (lookup) config = await getConfig();
    }
  }
  const next = apply(config, body);
  if (typeof next === "string") return NextResponse.json({ error: next }, { status: 400 });
  if (next !== config) await saveConfig(next);
  // Someone the host adds on the day is here; a removed name must not leave a mark behind.
  const added = body.action === "addPlayer" ? next.players.find((p) => !config.players.some((x) => x.id === p.id)) : null;
  if (added) await setCheckin(added.id, true);
  if (body.action === "removePlayer") await setCheckin(String(body.playerId), null);
  // New teams reuse ids t1..tN, so names and drawn hazard cards from the old teams must go.
  if (body.action === "drawCaptains" || body.action === "resetTeams") await Promise.all([clearTeamNames(), clearHazardDraw(null)]);
  return NextResponse.json({ ok: true, config: await getConfig() });
}

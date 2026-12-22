// Pure game logic: types, scoring, captain draw, team formation.

export type Player = {
  id: string;
  name: string;
  here: boolean;
  na: boolean;
  birthday?: boolean;
  teamId: string | null;
};

export type Team = { id: string; name: string; captainId: string };

export type Hole = {
  id: string;
  name: string;
  address: string;
  drink: string;
  na: string;
  par: number;
  time?: string;
  hazard?: string;
  /** Map pin. Filled from KNOWN_SPOTS or looked up when the host sets an address. */
  lat?: number;
  lng?: number;
};

export type Phase = "setup" | "captains" | "draft" | "play";

export type Config = {
  players: Player[];
  teams: Team[];
  holes: Hole[];
  phase: Phase;
  teamCount: number;
  drawId: number; // bumps every captain draw so phones can animate the reveal
  draftOrder: string[]; // captain ids in snake order, one entry per pick
  picks: string[]; // player ids picked in the draft, in order (for undo)
  hazardMode?: HazardMode; // "fixed" = host-written hazard per hole; "deck" = captains draw a card
};

export type Cell = {
  sips: number;
  pen: Record<string, number>;
  bon: Record<string, number>;
  mull: boolean;
  t?: number; // last saved (server time, ms) — orders the shame feed
};

/** Host-to-everyone messages: where the group is now, plus a one-line announcement. */
export type Broadcast = {
  nowHoleId: string | null;
  message: string;
  msgId: number;
  lastCall?: number | null; // when the current last call runs out (ms)
};
export const LAST_CALL_MS = 10 * 60 * 1000;
export const EMPTY_BROADCAST: Broadcast = { nowHoleId: null, message: "", msgId: 0 };

/** Hazard cards drawn from the deck, keyed `${teamId}:${holeId}`. */
export type HazardDraws = Record<string, string>;
export type HazardMode = "fixed" | "deck";

export type Cells = Record<string, Cell>; // key = `${playerId}:${holeId}`

/** Result of the "question about Anil" gate, per player. */
export type Entry = { tries: number; solved: boolean; bonus: boolean };
export type Entries = Record<string, Entry>;

/** Accept an answer if, ignoring case/punctuation/spaces, it matches any accepted answer. */
export const normAnswer = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
/** Edit distance (insert/delete/substitute/swap adjacent), for forgiving drunk typos. */
export function typoDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** Exact match after normalising; answers of 5+ letters also forgive one typo. */
export function answerMatches(guess: string, accepted: string[]): boolean {
  const g = normAnswer(guess);
  if (!g) return false;
  return accepted.some((a) => {
    const n = normAnswer(a);
    return !!n && (n === g || (n.length >= 5 && typoDistance(n, g) <= 1));
  });
}

/** Players matching a search; if nothing contains it, the closest names (typo-tolerant). */
export function searchPlayers<T extends { name: string }>(players: T[], q: string): { list: T[]; fuzzy: boolean } {
  const query = normAnswer(q);
  if (!query) return { list: players, fuzzy: false };
  const exact = players.filter((p) => normAnswer(p.name).includes(query));
  if (exact.length) return { list: exact, fuzzy: false };
  const words = (name: string) => name.split(/\s+/).map(normAnswer).filter(Boolean);
  // Compare against the start of each word so "kaet" finds Kate and "sav" finds Savannah.
  const score = (p: T) => Math.min(99, ...words(p.name).map((w) => typoDistance(w.slice(0, query.length), query)));
  const close = players
    .map((p) => ({ p, d: score(p) }))
    .filter((x) => x.d <= Math.max(1, Math.floor(query.length / 3)))
    .sort((x, y) => x.d - y.d)
    .map((x) => x.p);
  return { list: close.slice(0, 8), fuzzy: true };
}

export const PENALTIES = [
  { id: "spill", label: "Spill", emoji: "💦", v: 1 },
  { id: "pee", label: "Bathroom", emoji: "🚽", v: 2 },
  { id: "fall", label: "Fell over", emoji: "🤕", v: 2 },
  { id: "hazard", label: "Hazard", emoji: "⚠️", v: 1 },
  { id: "dnf", label: "Didn't finish", emoji: "🐢", v: 3 },
  { id: "puke", label: "Puke", emoji: "🤮", v: 5 },
] as const;

export const BONUSES = [
  { id: "ace", label: "Ace (1 sip)", emoji: "🎯", v: 1 },
  { id: "bday", label: "Bought Anil a drink", emoji: "🎂", v: 2 },
  { id: "outfit", label: "Golf outfit (once)", emoji: "🧢", v: 1 },
] as const;

/** Bonuses a player can claim only once in the whole game. */
export const ONCE_BONUSES: string[] = ["outfit"];

export function bonusUsedElsewhere(config: Config, cells: Cells, playerId: string, holeId: string, bonusId: string) {
  return config.holes.some((h) => h.id !== holeId && (cells[cellKey(playerId, h.id)]?.bon[bonusId] ?? 0) > 0);
}

export const TEAM_NAMES = [
  "Fore Play",
  "The Bogeymen",
  "Sand Trappers",
  "Par-Tee Animals",
  "Chip & Sip",
  "Putt Pirates",
  "Hole in One Direction",
  "The Mulligans",
  "Tee-Totallers",
  "Divot Divas",
];
export const BIRTHDAY_TEAM_NAME = "Birthday Squad 🎂";
export const TEAM_NAME_MAX = 30;

/** Validate a team name; returns the cleaned name or an error message. */
export function checkTeamName(config: Config, teamId: string, raw: string): { name: string } | { error: string } {
  const name = raw.replace(/\s+/g, " ").trim().slice(0, TEAM_NAME_MAX);
  if (!name) return { error: "Give your team a name" };
  if (!config.teams.some((t) => t.id === teamId)) return { error: "That team doesn't exist" };
  if (config.teams.some((t) => t.id !== teamId && t.name.toLowerCase() === name.toLowerCase()))
    return { error: "Another team already has that name" };
  return { name };
}

export const cellKey = (playerId: string, holeId: string) => `${playerId}:${holeId}`;

export const emptyCell = (): Cell => ({ sips: 0, pen: {}, bon: {}, mull: false });

export function isPlayed(c: Cell | undefined): boolean {
  return !!c && (c.sips > 0 || c.mull || (c.pen.dnf ?? 0) > 0);
}

const sumBy = (rec: Record<string, number>, list: readonly { id: string; v: number }[]) =>
  list.reduce((s, x) => s + (rec[x.id] ?? 0) * x.v, 0);

const extras = (cell: Cell) => sumBy(cell.pen, PENALTIES) - sumBy(cell.bon, BONUSES);

/** Not finishing counts as at least par before the +3, so bailing early never beats finishing. */
export function holeScore(cell: Cell, hole: Hole): number {
  if (cell.mull) return hole.par;
  const sips = cell.pen.dnf ? Math.max(hole.par, cell.sips) : cell.sips;
  return sips + extras(cell);
}

/**
 * What a hole adds to a player's total. Penalties or bonuses entered before the first sip count
 * straight away, without par (or a lone spill would look like a hole finished under par).
 */
export function holeTotals(cell: Cell | undefined, hole: Hole): { strokes: number; par: number; played: boolean } {
  if (!cell) return { strokes: 0, par: 0, played: false };
  if (!isPlayed(cell)) return { strokes: extras(cell), par: 0, played: false };
  return { strokes: holeScore(cell, hole), par: hole.par, played: true };
}

/**
 * Which hole a captain's scorecard opens on: the furthest of where the host says we are and the
 * team's own progress. Never jumps back because someone left early or skipped a bar.
 */
export function startHole(config: Config, cells: Cells, teamId: string, nowHoleId: string | null): number {
  const members = config.players.filter((p) => p.teamId === teamId);
  const here = members.filter((p) => p.here);
  const team = here.length ? here : members;
  const has = (h: Hole) => (p: Player) => isPlayed(cells[cellKey(p.id, h.id)]);
  let last = -1;
  config.holes.forEach((h, i) => { if (members.some(has(h))) last = i; });
  const progress = last < 0 ? 0 : team.every(has(config.holes[last])) ? last + 1 : last;
  const now = config.holes.findIndex((h) => h.id === nowHoleId);
  return Math.min(Math.max(progress, now), config.holes.length - 1);
}

export type PlayerTotal = {
  player: Player;
  strokes: number;
  par: number;
  toPar: number;
  thru: number;
  started: boolean; // has a hole or at least a penalty/bonus on the board
};

export function playerTotals(config: Config, cells: Cells): PlayerTotal[] {
  return config.players.map((player) => {
    let strokes = 0;
    let par = 0;
    let thru = 0;
    let started = false;
    for (const hole of config.holes) {
      const t = holeTotals(cells[cellKey(player.id, hole.id)], hole);
      strokes += t.strokes;
      par += t.par;
      if (t.played) thru++;
      if (t.played || t.strokes) started = true;
    }
    return { player, strokes, par, toPar: strokes - par, thru, started };
  });
}

export type TeamStanding = {
  team: Team;
  members: PlayerTotal[];
  avgStrokes: number;
  avgToPar: number;
  playing: number; // members with anything scored
};

/** Team score = average over members with anything scored. */
export function teamStandings(config: Config, cells: Cells): TeamStanding[] {
  const totals = playerTotals(config, cells);
  const rows = config.teams.map((team) => {
    const members = totals.filter((t) => t.player.teamId === team.id);
    const active = members.filter((m) => m.started);
    const n = active.length;
    const avgStrokes = n ? active.reduce((s, m) => s + m.strokes, 0) / n : 0;
    const avgToPar = n ? active.reduce((s, m) => s + m.toPar, 0) / n : 0;
    return { team, members, avgStrokes, avgToPar, playing: n };
  });
  return rows.sort((a, b) => {
    if (!!a.playing !== !!b.playing) return a.playing ? -1 : 1;
    return a.avgToPar - b.avgToPar;
  });
}

export function mulliganAllowance(p: Player, entry?: Entry): number {
  return (p.birthday ? 2 : 1) + (entry?.bonus ? 1 : 0);
}

export function mulligansUsed(config: Config, cells: Cells, playerId: string, exceptHoleId?: string) {
  return config.holes.filter((h) => h.id !== exceptHoleId && cells[cellKey(playerId, h.id)]?.mull).length;
}

export type Rng = () => number;

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Birthday player(s) are always captains; the rest are drawn at random from who's here. */
export function drawCaptains(players: Player[], n: number, rng: Rng): string[] {
  const here = players.filter((p) => p.here);
  const fixed = here.filter((p) => p.birthday).map((p) => p.id);
  const pool = shuffle(here.filter((p) => !p.birthday), rng).map((p) => p.id);
  return [...fixed, ...pool].slice(0, Math.max(1, Math.min(n, here.length)));
}

/** Snake order: A,B,C,C,B,A,A,B,C... truncated to `picks` entries. */
export function snakeOrder(captainIds: string[], picks: number): string[] {
  const out: string[] = [];
  let round = 0;
  while (out.length < picks && captainIds.length) {
    const r = round % 2 === 0 ? captainIds : [...captainIds].reverse();
    for (const id of r) if (out.length < picks) out.push(id);
    round++;
  }
  return out;
}

/**
 * Who's here: people who tapped "I'm here" or were marked by the host ("1"), never those marked away ("0").
 * With no mark, only the birthday captain and people already on a team count.
 */
export function withCheckins(config: Config, marks: Record<string, string | number>): Config {
  return {
    ...config,
    players: config.players.map((p) => {
      const m = marks[p.id];
      return { ...p, here: m === undefined ? !!p.birthday || !!p.teamId : String(m) === "1" };
    }),
  };
}

/** The team with the fewest people who are here. */
export function smallestTeam(c: Config): string | null {
  const size = (tid: string) => c.players.filter((p) => p.here && p.teamId === tid).length;
  return [...c.teams].sort((x, y) => size(x.id) - size(y.id))[0]?.id ?? null;
}

/** Place among everyone with a score (ties share a place). Null if they haven't started. */
export function rankOf(totals: PlayerTotal[], playerId: string): { rank: number; of: number } | null {
  const playing = totals.filter((t) => t.started);
  const me = playing.find((t) => t.player.id === playerId);
  return me ? { rank: 1 + playing.filter((t) => t.toPar < me.toPar).length, of: playing.length } : null;
}

/** Players who are here but not yet on a team. */
export function undrafted(config: Config): Player[] {
  return config.players.filter((p) => p.here && !p.teamId);
}

/** Deal undrafted players onto teams, smallest team first, so sizes differ by at most 1. */
export function randomFill(config: Config, rng: Rng): Config {
  const players = config.players.map((p) => ({ ...p }));
  const pool = shuffle(players.filter((p) => p.here && !p.teamId), rng);
  for (const p of pool) {
    const sizes = config.teams.map((t) => ({
      id: t.id,
      n: players.filter((x) => x.teamId === t.id).length,
    }));
    const min = Math.min(...sizes.map((s) => s.n));
    const options = sizes.filter((s) => s.n === min);
    p.teamId = options[Math.floor(rng() * options.length)].id;
  }
  return { ...config, players };
}

/** Build teams from the given captain ids (captain joins their own team). */
export function makeTeams(config: Config, captainIds: string[], rng: Rng): Config {
  const names = shuffle(TEAM_NAMES, rng);
  const players = config.players.map((p) => ({ ...p, teamId: null as string | null }));
  const teams: Team[] = captainIds.map((cid, i) => {
    const cap = players.find((p) => p.id === cid)!;
    const id = `t${i + 1}`;
    cap.teamId = id;
    return { id, captainId: cid, name: cap.birthday ? BIRTHDAY_TEAM_NAME : names[i % names.length] };
  });
  return { ...config, players, teams };
}

/** Whose pick is it in the draft (or null when done). */
export function currentPicker(config: Config): string | null {
  if (config.phase !== "draft") return null;
  if (undrafted(config).length === 0) return null;
  // Worked out live (not from a fixed-length list) so people checking in mid-draft always get a turn.
  const n = config.picks.length;
  return snakeOrder(config.teams.map((t) => t.captainId), n + 1)[n] ?? null;
}

export function slug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function fmtToPar(n: number): string {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return "E";
  return r > 0 ? `+${r}` : `${r}`;
}

/** Entry question: typed answers (`answers`) or multiple choice (`choices` + index of the right one in `correct`). */
export type Gate = { question: string; answers: string[]; hint: string; choices?: string[]; correct?: number };

export const isMultipleChoice = (g: Gate) =>
  !!g.choices && g.choices.length >= 2 && typeof g.correct === "number" && g.correct >= 0 && g.correct < g.choices.length;
export const gateEnabled = (g: Gate) => !!g.question && (isMultipleChoice(g) || g.answers.length > 0);

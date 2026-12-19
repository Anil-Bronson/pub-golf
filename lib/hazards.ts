import type { Config, HazardDraws } from "./game";

/** The hazard deck. Captains draw one card per hole when hazard mode is "deck". */
export const HAZARD_DECK: string[] = [
  // chill
  "🤫 Silent hole: no talking until your drink is done. Speak = +1",
  "🥂 Toast master: clink and say something nice about Anil before every sip. Skip it = +1",
  "↩️ Left lane: everyone shifts one seat left. Caught in your old spot = +1",
  "📵 Phone stack: phones in the middle (captain keeps theirs to score). First to grab = +1",
  "🏴‍☠️ Accent hole: team picks an accent. Break character = +1",
  "🍺 Coaster flip: one try to flip and catch a coaster. Miss = +1",
  "🥫 Sticky fingers: your drink never leaves your hand. Set it down = +1",
  "👍 Thumb master: captain sneaks a thumb on the table. Last to copy = +1",
  "🇲🇽 Habla español: order in Spanish (or any language you don't speak). Fail = +1",
  "🧐 Pinkies out: drink with your pinky up. Caught pinky-down = +1",
  // unhinged
  "📣 Hype man: you're assigned a teammate and must cheer every one of their sips. Miss one = +1",
  "🙃 Opposite day: yes means no, no means yes (not with the bartender). Slip up = +1",
  "🗿 Statue: captain yells STATUE any time. First to move in 10 sec = +1",
  "🔁 Wrong name: you answer only to the name of the person on your left. Real name = +1",
  "🦖 T-rex arms: elbows glued to your ribs the whole hole. Caught = +1",
  "🎙️ Narrator: one of you narrates the team like a nature doc. Team votes the worst attempt: +1",
  "💍 Marry/shag/kill: captain names 3 bars on the route. Answer in 5 sec or +1",
  "🎥 Stranger danger: get a stranger to say 'happy birthday Anil' on video. Fail = +1 each (be nice, take no for an answer)",
  "🫲 Bunker: drink with your non-dominant hand. Caught = +1",
  "🙊 No names: say anyone's name = +1. Nicknames only",
  "🎂 Dealer's choice: Anil makes up this hazard on the spot. No appeals.",
];

/** Pick a card this team hasn't drawn yet (falls back to the full deck once they've seen it all). */
export function pickHazard(config: Config, draws: HazardDraws, teamId: string, rng: () => number): string {
  const seen = new Set(
    config.holes.map((h) => draws[`${teamId}:${h.id}`]).filter((x): x is string => !!x),
  );
  const fresh = HAZARD_DECK.filter((c) => !seen.has(c));
  const pool = fresh.length ? fresh : HAZARD_DECK;
  return pool[Math.floor(rng() * pool.length)];
}

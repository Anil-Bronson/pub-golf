import { Config, Hole, Player, slug } from "./game";

const NAMES = [
  "Anil Bronson", "Arianna", "Joseph Masaro", "Nik B", "Anneliese Wong", "Ethan McTavish",
  "Arsheya Seraji", "Yasmine", "Colin Zargarpour", "Trent Walsh", "Jehan", "Anju",
  "Aidan", "Annabella Montagano", "Asia Batista-Wong", "Jayden Jordan", "Gaby", "Serina",
  "Gurcharn Hoonjan", "Nora", "James Ting", "Jadyn", "Savannah Bacchus", "Maxim S",
  "Trevor H", "Kate", "Lucy", "Lauren", "Sally", "Linda",
  "Izzy", "Annika", "Evan",
];

export const seedPlayers = (): Player[] =>
  NAMES.map((name) => ({
    id: slug(name),
    name,
    here: true,
    na: false,
    birthday: name === "Anil Bronson",
    teamId: null,
  }));

export const seedHoles = (): Hole[] => [
  { id: "h1", name: "The Opener — Tall Boy", address: "Meet-up spot TBD", drink: "Your own tall boy (473 ml can)", na: "Tall NA beer or soda", par: 6, time: "1:00 pm", hazard: "Sticky fingers: the can never leaves your hand. Set it down = +1" },
  { id: "h2", name: "Streetcar Brewing", address: "123A 1st St E", drink: "Pint", na: "Soda", par: 4, time: "1:45 pm", hazard: "Thumb master: the captain sneaks a thumb onto the table any time. Last to copy = +1" },
  { id: "h3", name: "La Cervecería Astilleros", address: "226 Esplanade E", drink: "Mexican lager", na: "Jarritos", par: 4, time: "2:30 pm", hazard: "Habla español: order your drink in Spanish or take +1" },
  { id: "h4", name: "Beere Brewing", address: "312 Esplanade E", drink: "Half pint", na: "Kombucha or soda", par: 3, time: "3:15 pm", hazard: "No names: call anyone by their name = +1. Nicknames only" },
  { id: "h5", name: "North Point Brewing", address: "266 1st St E", drink: "Pint", na: "Soda", par: 4, time: "4:00 pm", hazard: "Water hazard: no bathroom breaks (+2 as usual if you go)" },
  { id: "h6", name: "Copperpenny Distilling", address: "103-288 Esplanade E", drink: "Cocktail", na: "Mocktail", par: 3, time: "4:45 pm", hazard: "Pinkies out: it's a classy joint. Caught drinking pinky-down = +1" },
  { id: "h7", name: "Shaketown Brewing", address: "105-288 Esplanade E", drink: "Pint", na: "Soda", par: 4, time: "5:30 pm", hazard: "Bunker: drink with your non-dominant hand (+1 if caught)" },
  { id: "h8", name: "Tap & Barrel Shipyards — 19th Hole", address: "8 Lonsdale Ave", drink: "Birthday shot", na: "NA shot", par: 1, time: "6:30 pm", hazard: "Birthday serenade: your team sings Happy Birthday to Anil before the shot. Team votes the weakest singer, they take +1" },
];

export const seedConfig = (): Config => ({
  players: seedPlayers(),
  teams: [],
  holes: seedHoles(),
  phase: "setup",
  teamCount: 6,
  drawId: 0,
  draftOrder: [],
  picks: [],
});

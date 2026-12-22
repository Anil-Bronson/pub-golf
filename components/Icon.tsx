/** The app's one icon set: 24px grid, single stroke weight, drawn for this site. Penalties, bonuses and awards use their own ids. */
const PATHS = {
  flag: "M6 21V3l12 4.5L6 12",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0V4ZM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 21h8M9.5 18h5",
  teams: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.6c2.2.8 3.5 2.8 3.5 5.4",
  map: "M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2",
  megaphone: "M4 10v4h3l9 4.5v-13L7 10H4ZM7.5 14.5 9 20h2.5L10 15.7M19 9.5a4 4 0 0 1 0 5",
  pencil: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20ZM14 6.5 17.5 10",
  undo: "M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9",
  check: "M4.5 12.5 10 18 19.5 6.5",
  x: "M6 6l12 12M18 6 6 18",
  chevron: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  back: "M15 5l-7 7 7 7",
  arrow: "M4 12h15M13 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  pint: "M6 4h12l-1.5 17h-9L6 4ZM6.5 9c2 1.6 3.5-1.2 5.5 0s3.5 1.6 5.5 0",
  soda: "M7 8h10l-1.3 13H8.3L7 8ZM5.5 8h13M12 8l1.5-5H17",
  crown: "M4 18h16M4 15 3 6.5l5 4L12 4l4 6.5 5-4L20 15H4Z",
  lock: "M6 11h12v9H6v-9ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2",
  receipt: "M5 3v18l2.3-1.6L9.7 21l2.3-1.6L14.3 21l2.3-1.6L19 21V3l-2.4 1.6L14.3 3 12 4.6 9.7 3 7.3 4.6 5 3ZM9 9.5h6M9 13.5h6",
  camera: "M4 8h3.5L9 5.5h6L16.5 8H20v11H4V8ZM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z",
  cards: "M9 4h10v13H9V4ZM9 7.5 5 8.6 8 20l8.5-2.3",
  dice: "M4 4h16v16H4V4ZM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01",
  hand: "M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2 7-6 7-3 0-4.5-1.5-6-4.5L3.7 13.5c-.6-1.5 1.3-2.5 2.3-1.2L8 14.5",
  walk: "M13 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12.5 8 10 14l3.5 2.5L14.5 21M10 14l-1 3.5L6 21M8 12l1-3 3.5-1 2.5 3.5 3 1",
  phone: "M7 3h10v18H7V3ZM11 18h2",
  qr: "M4 4h6v6H4V4ZM14 4h6v6h-6V4ZM4 14h6v6H4v-6ZM14 14h2.5v2.5H14V14ZM20 14v2M14 20h2M18.5 18.5H20V20",
  medal: "M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM8.5 10 5 3h4.5L12 8l2.5-5H19l-3.5 7M12 12.5v5",
  // penalties
  spill: "M12 3.5s6.5 7 6.5 11a6.5 6.5 0 0 1-13 0c0-4 6.5-11 6.5-11ZM9 15a3 3 0 0 0 3 3",
  pee: "M7 3h9v9H7V3ZM5 12h14c0 3.5-2 5.5-5 6v3H8.5v-4.5C6.5 15.5 5 14 5 12Z",
  fall: "M6.5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM3 20h18M8.5 9.5l5 3.5 6-1M13.5 13l-2.5 3.5H6M13.5 13l4 3.5",
  hazard: "M12 4 2.8 20h18.4L12 4ZM12 10v4.5M12 17.2v.1",
  dnf: "M6 3h12M6 21h12M7.5 3c0 5 9 6.5 9 9s-9 4-9 9M16.5 3c0 5-9 6.5-9 9s9 4 9 9",
  puke: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM7.5 8l3 1.5-3 1.5M16.5 8l-3 1.5 3 1.5M9 20.5V16a3 3 0 0 1 6 0v4.5",
  // bonuses and moments
  ace: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 12h.01",
  bday: "M4 20h16v-7H4v7ZM4 16.5c2.7 1.8 5.3-1.8 8 0s5.3 1.8 8 0M8 13V9.5M12 13V9.5M16 13V9.5M8 6.5V6M12 6.5V6M16 6.5V6",
  outfit: "M4 15a8 8 0 0 1 16 0M4 15h12.5c2.5 0 4.5.8 5 2.5H10c-3 0-6-.8-6-2.5ZM12 7V5.5",
  mull: "M5 12a7 7 0 0 1 12-5l2.5 2.5M19.5 4.5v5h-5M19 12a7 7 0 0 1-12 5l-2.5-2.5M4.5 19.5v-5h5",
  // awards
  low: "M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM8.5 10 5 3h4.5L12 8l2.5-5H19l-3.5 7M12 12.5v5",
  star: "m12 3.5 2.6 5.6 6.1.7-4.5 4.1 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.8l6.1-.7L12 3.5Z",
  collapse: "M3 6l6 6 4-4 8 9M21 11v6h-6",
  chaos: "M4 5h16M6 9h12M9 13h8M10 17h4M11.5 21h1",
} as const;

export type IconName = keyof typeof PATHS;
const ALIAS: Record<string, IconName> = { sharp: "ace", bonus: "star", slow: "dnf" };

export default function Icon({ name, size = 22, className = "" }: { name: IconName | string; size?: number; className?: string }) {
  const d = PATHS[(ALIAS[name] ?? name) as IconName] ?? PATHS.flag;
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

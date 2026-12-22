/** The mark: a pint with a flagstick planted in it. */
export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M38 4v26" stroke="var(--cream)" strokeWidth="3" strokeLinecap="round" />
      <path d="M39 4l17 6-17 6Z" fill="var(--pink)" />
      <path d="M16 25h32l-4 36H20Z" fill="var(--gold)" />
      <path d="M23 33l2 21" stroke="var(--cream)" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      <path d="M13 24c0-4 3.5-6.5 7.5-6 2-3 7-3.5 9.5-1 2.5-2.5 8-2.5 10 .5 5-1.5 11 1.5 11 6 0 3.5-2.5 5.5-5.5 5.5H35v5a3 3 0 0 1-6 0v-5H18.5C15.5 29 13 27 13 24Z" fill="var(--cream)" />
    </svg>
  );
}

/** Event title block for the entry and waiting screens. */
export function Masthead() {
  return (
    <header className="masthead">
      <Logo size={72} />
      <div>
        <h1>Anil&apos;s Birthday Pub Golf</h1>
        <p>Lower Lonsdale, Sunday 27 December</p>
      </div>
    </header>
  );
}

// Ten club flags. Teams are numbered t1–t10, so each keeps its flag all night, whatever it's renamed to.
const FLAGS: { a: string; b?: string; cut?: "half" | "bar" | "dot" | "chevron" }[] = [
  { a: "gold" }, { a: "emerald" }, { a: "pink" }, { a: "cream" },
  { a: "gold", b: "forest", cut: "half" }, { a: "cream", b: "emerald-d", cut: "bar" },
  { a: "pink", b: "cream", cut: "half" }, { a: "emerald-d", b: "cream", cut: "dot" },
  { a: "cream", b: "danger", cut: "chevron" }, { a: "forest", b: "gold", cut: "bar" },
];

export function Pennant({ teamId, size = 30 }: { teamId: string; size?: number }) {
  const n = Math.max(0, (Number(teamId.replace(/\D/g, "")) || 1) - 1);
  const f = FLAGS[n % FLAGS.length];
  const id = `pn-${teamId}`;
  return (
    <svg className="pennant" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <clipPath id={id}><path d="M7 3h22l-6 7 6 7H7Z" /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="32" height="20" fill={`var(--${f.a})`} />
        {f.cut === "half" && <rect y="10" width="32" height="10" fill={`var(--${f.b})`} />}
        {f.cut === "bar" && <rect y="7.5" width="32" height="5" fill={`var(--${f.b})`} />}
        {f.cut === "dot" && <circle cx="15" cy="10" r="3.5" fill={`var(--${f.b})`} />}
        {f.cut === "chevron" && <path d="M7 3l8 7-8 7Z" fill={`var(--${f.b})`} />}
      </g>
      <path d="M6 2v28" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

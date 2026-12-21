"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useGame } from "./useGame";
import { searchPlayers } from "@/lib/game";

type Step = "name" | "question" | "result";

// Roasts for wrong answers. First miss is gentle, then it gets personal.
const FIRST_MISS = [
  "I can't believe you didn't know this… 😐",
  "Wow. Okay. Anil will be hearing about this.",
  "Nope! 🙅 That's a no from the birthday boy.",
  "Bold answer. Wrong, but bold.",
];
const REPEAT_MISS = [
  "{n}… are you even friends with Anil?",
  "Do you actually know Anil or did you just come for the beer? 🍺",
  "That bonus mulligan is long gone. Keep guessing though.",
  "Anil is crying somewhere right now. 😢",
  "Should we check your invite? 🧐",
  "Incredible. Every answer except the right one.",
  "Somewhere, a stranger knows this better than you, {n}.",
  "You've been to how many of his birthdays?? 🎂",
  "This is going straight into the birthday speech. 🎤",
  "Wrong again. Sip of shame. 🫗",
  "Not even close. Like, sand-trap close.",
  "{n}, I'm not mad. I'm just disappointed.",
];
let lastRoast = "";
function roast(tries: number, name: string): string {
  const pool = tries <= 1 ? FIRST_MISS : REPEAT_MISS;
  let line = lastRoast;
  while (line === lastRoast) line = pool[Math.floor(Math.random() * pool.length)];
  lastRoast = line;
  return line.replaceAll("{n}", name);
}

/** First-visit gate: pick your name, answer the question about Anil. First try right = bonus mulligan. */
export default function Gate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state } = useGame();
  const [me, setMe] = useState<string | null | undefined>(undefined);
  const [again, setAgain] = useState(false);
  // Polls can lag a few seconds behind our own answer; don't re-ask someone who just got in.
  const graceUntil = useRef(0);
  useEffect(() => setMe(localStorage.getItem("pg-me")), []);

  // Already joined on this phone, but the host reset the answers (or removed them): ask again.
  useEffect(() => {
    if (!me || !state || Date.now() < graceUntil.current) return;
    const known = state.config.players.some((p) => p.id === me);
    if (!known || (state.question.enabled && !state.entries[me]?.solved)) setAgain(true);
  }, [me, state]);

  const enter = (id: string) => {
    graceUntil.current = Date.now() + 15000;
    setAgain(false);
    setMe(id);
  };

  if (path.startsWith("/host") || path.startsWith("/qr") || (me && !again)) return <>{children}</>;
  if (me === undefined) return <main className="wrap"><p className="muted">Loading…</p></main>;
  const returning = me && state?.config.players.some((p) => p.id === me) ? me : null;
  return <GateScreen onEnter={enter} returning={returning} />;
}

/** `returning` = someone who joined before a reset: skip the name list and go straight to the question. */
function GateScreen({ onEnter, returning }: { onEnter: (id: string) => void; returning: string | null }) {
  const { state } = useGame();
  const setMe = onEnter;
  const [step, setStep] = useState<Step>(returning ? "question" : "name");
  const [pick, setPick] = useState<string | null>(returning);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; good?: boolean; hint?: string } | null>(null);
  const [bonus, setBonus] = useState(false);
  const [filter, setFilter] = useState("");
  const [wrong, setWrong] = useState<number[]>([]);

  if (!state) return <main className="wrap"><p className="muted">Loading…</p></main>;

  const players = [...state.config.players].sort((a, b) => a.name.localeCompare(b.name));
  const found = searchPlayers(players, filter);
  const chosen = players.find((p) => p.id === pick);
  const enter = () => {
    localStorage.setItem("pg-me", pick!);
    setMe(pick!);
  };

  const submit = async (choice?: number) => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/gate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(choice === undefined ? { playerId: pick, answer } : { playerId: pick, choice }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (j.correct) {
        setBonus(!!j.entry?.bonus);
        setStep("result");
      } else {
        setMsg({ text: roast(j.entry.tries, chosen?.name.split(" ")[0] ?? "friend"), hint: j.hint });
        setAnswer("");
        if (choice !== undefined) setWrong((w) => [...w, choice]);
      }
    } catch (e) {
      setMsg({ text: (e as Error).message || "No signal — try again" });
    } finally {
      setBusy(false);
    }
  };

  const choose = async (id: string) => {
    setPick(id);
    setMsg(null);
    const entry = state.entries[id];
    if (entry?.solved) {
      setBonus(entry.bonus);
      setStep("result");
    } else if (!state.question.enabled) {
      // No question set — let them straight in (server records it, no bonus).
      await fetch("/api/gate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerId: id }) });
      localStorage.setItem("pg-me", id);
      setMe(id);
    } else setStep("question");
  };

  return (
    <main className="wrap" style={{ paddingBottom: 40 }}>
      <h1>⛳ Anil&apos;s Birthday Pub Golf</h1>
      <p className="sub">Lower Lonsdale · Sunday, Dec 27 · 🎂</p>

      {step === "name" && (
        <>
          <h2 style={{ marginTop: 8 }}>Who are you?</h2>
          <input className="text" placeholder="Search your name" value={filter} onChange={(e) => setFilter(e.target.value)} />
          {found.fuzzy && found.list.length > 0 && <p className="small muted" style={{ marginTop: 10 }}>Did you mean…</p>}
          <div className="pickgrid" style={{ marginTop: 10 }}>
            {found.list.map((p) => (
              <button key={p.id} className="pickbtn" onClick={() => choose(p.id)}>{p.name}</button>
            ))}
          </div>
          {found.list.length === 0 && (
            <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => setFilter("")}>No match. Show everyone</button>
          )}
          <p className="small muted" style={{ marginTop: 14 }}>Not on the list? Find Anil and he&apos;ll add you.</p>
        </>
      )}

      {step === "question" && chosen && (
        <>
          <div className="card pop" style={{ marginTop: 8 }}>
            <div className="small muted">Hey {chosen.name.split(" ")[0]} 👋 To get in, answer this about the birthday boy:</div>
            <div style={{ fontSize: 22, fontWeight: 800, margin: "10px 0 14px" }}>{state.question.text}</div>
            {state.question.choices.length ? (
              <div className="stack">
                {state.question.choices.map((c, i) => {
                  const out = wrong.includes(i);
                  return (
                    <button
                      key={i}
                      className={`btn big choice ${out ? "out" : ""}`}
                      disabled={busy || out}
                      onClick={() => submit(i)}
                    >
                      <span className="letter">{String.fromCharCode(65 + i)}</span>
                      <span className="grow" style={{ textAlign: "left" }}>{c}</span>
                      {out && <span>❌</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <input className="text" autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer" autoCapitalize="off" autoCorrect="off" />
                <button className="btn big primary" style={{ marginTop: 10 }} disabled={busy || !answer.trim()}>
                  {busy ? "Checking…" : "Tee off ⛳"}
                </button>
              </form>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>Get it right on the first try → <b>bonus mulligan</b> 🎂</p>
          </div>
          {msg && (
            <div className="banner err pop" style={{ marginTop: 10 }}>
              {msg.text}
              {msg.hint && <div style={{ marginTop: 4, fontWeight: 500 }}>💡 Hint: {msg.hint}</div>}
            </div>
          )}
          <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => { setStep("name"); setPick(null); setWrong([]); setMsg(null); }}>← That&apos;s not me</button>
        </>
      )}

      {step === "result" && chosen && (
        <div className="card pop" style={{ textAlign: "center", marginTop: 8 }}>
          <div style={{ fontSize: 64 }}>{bonus ? "🎉" : "✅"}</div>
          <div style={{ fontSize: 24, fontWeight: 850 }}>{bonus ? "First try! Bonus mulligan earned" : `You're in, ${chosen.name.split(" ")[0]}!`}</div>
          <p className="muted">{bonus ? "You've got an extra 🎂 mulligan for the round." : "Grab your tall boy. See you at hole 1."}</p>
          <button className="btn big primary" onClick={enter}>Let&apos;s go →</button>
        </div>
      )}
    </main>
  );
}

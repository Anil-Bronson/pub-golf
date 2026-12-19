"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame } from "./useGame";

type Step = "name" | "question" | "result";

/** First-visit gate: pick your name, answer the question about Anil. First try right = bonus mulligan. */
export default function Gate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [me, setMe] = useState<string | null | undefined>(undefined);
  useEffect(() => setMe(localStorage.getItem("pg-me")), []);
  if (path.startsWith("/host") || me) return <>{children}</>;
  if (me === undefined) return <main className="wrap"><p className="muted">Loading…</p></main>;
  return <GateScreen onEnter={setMe} />;
}

function GateScreen({ onEnter }: { onEnter: (id: string) => void }) {
  const { state } = useGame();
  const setMe = onEnter;
  const [step, setStep] = useState<Step>("name");
  const [pick, setPick] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; good?: boolean; hint?: string } | null>(null);
  const [bonus, setBonus] = useState(false);
  const [filter, setFilter] = useState("");

  if (!state) return <main className="wrap"><p className="muted">Loading…</p></main>;

  const players = [...state.config.players].sort((a, b) => a.name.localeCompare(b.name));
  const chosen = players.find((p) => p.id === pick);
  const enter = () => {
    localStorage.setItem("pg-me", pick!);
    setMe(pick!);
  };

  const submit = async () => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/gate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: pick, answer }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (j.correct) {
        setBonus(!!j.entry?.bonus);
        setStep("result");
      } else {
        setMsg({ text: ["Nope! 🙅 Try again.", "Still no… how well do you know Anil?", "Wrong again 😬"][Math.min(j.entry.tries - 1, 2)], hint: j.hint });
        setAnswer("");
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
          <div className="pickgrid" style={{ marginTop: 10 }}>
            {players
              .filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))
              .map((p) => (
                <button key={p.id} className="pickbtn" onClick={() => choose(p.id)}>{p.name}</button>
              ))}
          </div>
          <p className="small muted" style={{ marginTop: 14 }}>Not on the list? Find Anil and he&apos;ll add you.</p>
        </>
      )}

      {step === "question" && chosen && (
        <>
          <div className="card pop" style={{ marginTop: 8 }}>
            <div className="small muted">Hey {chosen.name.split(" ")[0]} 👋 To get in, answer this about the birthday boy:</div>
            <div style={{ fontSize: 22, fontWeight: 800, margin: "10px 0 14px" }}>{state.question.text}</div>
            <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <input className="text" autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer" autoCapitalize="off" autoCorrect="off" />
              <button className="btn big primary" style={{ marginTop: 10 }} disabled={busy || !answer.trim()}>
                {busy ? "Checking…" : "Tee off ⛳"}
              </button>
            </form>
            <p className="small muted" style={{ marginBottom: 0 }}>Get it right on the first try → <b>bonus mulligan</b> 🎂</p>
          </div>
          {msg && (
            <div className="banner err pop" style={{ marginTop: 10 }}>
              {msg.text}
              {msg.hint && <div style={{ marginTop: 4, fontWeight: 500 }}>💡 Hint: {msg.hint}</div>}
            </div>
          )}
          <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => { setStep("name"); setPick(null); }}>← That&apos;s not me</button>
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

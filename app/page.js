"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, QUESTIONS, ROLES, COMPANY_TYPES, LEVELS, SAMPLES } from "../lib/questions.js";
import { DIMENSIONS } from "../lib/scoring.js";

const LS_KEY = "interview-coach-ai-history-v1";
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Home() {
  const [role, setRole] = useState("Senior AI Product Manager");
  const [companyType, setCompanyType] = useState(COMPANY_TYPES[1]);
  const [level, setLevel] = useState("Senior");
  const [category, setCategory] = useState("ai-strategy");
  const [questionId, setQuestionId] = useState("ai1");
  const [answer, setAnswer] = useState("");
  const [transcript, setTranscript] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const [sample, setSample] = useState(null); // "strong" | "weak"
  const timer = useRef(null);

  const questions = useMemo(() => QUESTIONS.filter((q) => q.category === category), [category]);
  const question = QUESTIONS.find((q) => q.id === questionId) || questions[0];
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const target = (question?.minutes || 6) * 60;

  useEffect(() => {
    try { setHistory(JSON.parse(localStorage.getItem(LS_KEY) || "[]")); } catch { setHistory([]); }
  }, []);
  useEffect(() => {
    if (running) timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer.current);
  }, [running]);

  function pickCategory(id) {
    setCategory(id);
    const first = QUESTIONS.find((q) => q.category === id);
    if (first) selectQuestion(first.id);
  }
  function selectQuestion(id) {
    setQuestionId(id); setResult(null); setError(""); setSeconds(0); setRunning(false);
  }
  function shuffle() {
    const pool = QUESTIONS.filter((q) => q.id !== questionId);
    const q = pool[Math.floor(Math.random() * pool.length)];
    setCategory(q.category); selectQuestion(q.id);
  }

  async function score() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/score", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer, questionId: question.id, category, role, level, companyType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scoring failed");
      setResult(data); setRunning(false);
      const entry = {
        id: Date.now(), at: new Date().toISOString(), overall: data.overall, mode: data.mode,
        category, prompt: question.prompt, role, level, seconds, words: data.wordCount,
        scores: data.scores,
      };
      const next = [entry, ...history].slice(0, 100);
      setHistory(next);
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
      document.getElementById("feedback")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function answerFollowUp() {
    if (!result?.followUp) return;
    setAnswer((a) => `${a.trim()}\n\n[Follow-up: ${result.followUp}]\n`);
    setSeconds(0); setRunning(true);
    document.getElementById("answer-box")?.focus();
  }
  function exportHistory() {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "interview-coach-history.json"; a.click();
    URL.revokeObjectURL(a.href);
  }
  const avg = history.length ? Math.round(history.reduce((s, h) => s + h.overall, 0) / history.length) : null;
  const best = history.length ? Math.max(...history.map((h) => h.overall)) : null;
  const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;

  return (
    <div className="wrap">
      <header className="hero">
        <div className="kicker">Interview Coach AI</div>
        <h1>Practise like it&apos;s the <em>real panel.</em></h1>
        <p>Timed PM &amp; AI PM interview questions, a transparent five-dimension rubric, specific gaps,
          an improved answer outline, and a follow-up question that probes your weakest point.
          Your progress stays in this browser — no account, nothing uploaded.</p>
        <div className="badges">
          <span className="badge solid">{QUESTIONS.length} questions · 5 categories</span>
          <span className="badge">Mock scoring by default — clearly labelled</span>
          <span className="badge">Optional Claude scoring with your own API key</span>
          <span className="badge">Progress saved locally</span>
        </div>
      </header>

      <section className="card" aria-label="Target role">
        <h2>1 · Your target</h2>
        <p className="sub">The rubric is weighted for this role — AI knowledge counts more for AI PM roles and AI questions.</p>
        <div className="row">
          <div><label htmlFor="role">Role</label>
            <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div><label htmlFor="company">Company type</label>
            <select id="company" value={companyType} onChange={(e) => setCompanyType(e.target.value)}>
              {COMPANY_TYPES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label htmlFor="level">Level</label>
            <select id="level" value={level} onChange={(e) => setLevel(e.target.value)}>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}</select></div>
        </div>
      </section>

      <div className="grid">
        <main>
          <section className="card" aria-label="Question bank">
            <h2>2 · Pick a question</h2>
            <p className="sub">{CATEGORIES.find((c) => c.id === category)?.blurb}</p>
            <div className="tabs" role="tablist" aria-label="Categories">
              {CATEGORIES.map((c) => (
                <button key={c.id} role="tab" aria-selected={category === c.id}
                  className={`tab ${category === c.id ? "active" : ""}`} onClick={() => pickCategory(c.id)}>
                  {c.icon} {c.label}
                </button>
              ))}
              <button className="tab" onClick={shuffle}>⇄ Surprise me</button>
            </div>
            <div className="qlist">
              {questions.map((q) => (
                <button key={q.id} className={`qbtn ${q.id === question.id ? "active" : ""}`} onClick={() => selectQuestion(q.id)}>
                  <span>{q.prompt}</span>
                  <span className="qmeta">{q.difficulty} · {q.minutes} min</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card" aria-label="Your answer">
            <h2>3 · Answer against the clock</h2>
            <p className="prompt">{question.prompt}</p>
            <p className="context">{question.context} Target: about {question.minutes} minutes, 180–400 words.</p>
            <div className="timerbar">
              <div className={`clock ${seconds > target ? "over" : ""}`} aria-label="Elapsed time">{fmt(seconds)}</div>
              <button className="btn small plum" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : seconds ? "Resume" : "Start timer"}</button>
              <button className="btn small ghost" onClick={() => { setSeconds(0); setRunning(false); }}>Reset</button>
              <span className="meta">{words} words{seconds > target ? " · over target time — practise tightening" : ""}</span>
            </div>
            <label htmlFor="answer-box">Your answer (speak it aloud first, then write what you said)</label>
            <textarea id="answer-box" value={answer} onChange={(e) => setAnswer(e.target.value)}
              placeholder="First, I would…  (structure it, quantify it, name the trade-off)" />
            <div className="timerbar">
              <button className="btn small ghost" onClick={() => setShowTranscript((s) => !s)}>
                {showTranscript ? "Hide" : "🎙 Paste a voice transcript instead"}
              </button>
              <button className="btn small ghost" onClick={() => setAnswer(SAMPLES.strong.text)}>Load strong sample</button>
              <button className="btn small ghost" onClick={() => setAnswer(SAMPLES.weak.text)}>Load weak sample</button>
              <button className="btn small ghost" onClick={() => setAnswer("")}>Clear</button>
            </div>
            {showTranscript && (
              <div>
                <label htmlFor="transcript">Voice transcript (from your phone&apos;s voice-to-text, or any recorder)</label>
                <textarea id="transcript" className="small" value={transcript} onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Paste the transcript of your spoken answer here…" />
                <div className="timerbar">
                  <button className="btn small" disabled={!transcript.trim()}
                    onClick={() => { setAnswer(transcript.trim()); setTranscript(""); }}>Use transcript as my answer</button>
                  <span className="meta">No audio is recorded or uploaded by this app.</span>
                </div>
              </div>
            )}
            {error && <div className="error" role="alert">{error}</div>}
            <button className="btn" disabled={busy || words < 8} onClick={score}>
              {busy ? "Scoring…" : "Score my answer →"}
            </button>
            <span className="meta">  {words < 8 ? "Write at least a few sentences to score." : "Mock heuristic scoring unless a Claude key is set on the server."}</span>
          </section>

          {result && (
            <section className="card" id="feedback" aria-label="Feedback">
              <h2>4 · Feedback</h2>
              <div className="scorehead">
                <div className="ring" style={{ "--p": result.overall }}>
                  <div><div><b>{result.overall}</b><br /><span>/ 100</span></div></div>
                </div>
                <div>
                  <span className={`mode ${result.mode === "claude" ? "claude" : ""}`}>
                    {result.mode === "claude" ? "Scored by Claude (your key)" : "Mock scoring — heuristic"}
                  </span>
                  <p className="verdict">{result.verdict}</p>
                  <p className="meta">{result.wordCount} words · weakest dimension: {DIMENSIONS.find((d) => d.id === result.weakest)?.label}</p>
                </div>
              </div>

              {DIMENSIONS.map((d) => (
                <div className="bar" key={d.id}>
                  <div className="top"><span>{d.label} <span className="hint">— {d.hint}</span></span><span>{result.scores[d.id]}</span></div>
                  <div className="track"><div className="fill" style={{ width: `${result.scores[d.id]}%` }} /></div>
                </div>
              ))}

              <div className="row2">
                <div><h3>✓ Strengths</h3><ul className="tight">{result.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                <div><h3>△ Gaps to fix</h3><ul className="tight">{result.gaps.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
              </div>

              <h3>Improved answer outline</h3>
              <ol className="tight">{result.outline.map((s, i) => <li key={i}>{s}</li>)}</ol>

              <div className="followup">
                <b>Follow-up question</b> <span className="meta">(probes your weakest dimension)</span>
                <p style={{ margin: "6px 0 10px", fontSize: 17 }}>{result.followUp}</p>
                <button className="btn small" onClick={answerFollowUp}>Answer the follow-up</button>
              </div>
              <p className="meta" style={{ marginTop: 14 }}>{result.note}</p>
            </section>
          )}
        </main>

        <aside>
          <section className="card" aria-label="Progress history">
            <h2>Your progress</h2>
            {history.length === 0 ? (
              <p className="sub">No scored answers yet. Score one and it will appear here — stored only in this browser (localStorage).</p>
            ) : (
              <>
                <p className="sub">{history.length} attempt{history.length > 1 ? "s" : ""} · average <b>{avg}</b> · best <b>{best}</b></p>
                <div className="spark" aria-hidden="true">
                  {[...history].reverse().slice(-24).map((h) => <i key={h.id} style={{ height: `${Math.max(8, h.overall)}%` }} title={String(h.overall)} />)}
                </div>
                <div className="hist">
                  {history.slice(0, 8).map((h) => (
                    <div className="histitem" key={h.id}>
                      <span className="n">{h.overall}</span>
                      <span className="t">{h.prompt}
                        <small>{catLabel(h.category)} · {h.role} · {new Date(h.at).toLocaleDateString()} · {h.mode} scoring · {fmt(h.seconds || 0)}</small>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="timerbar">
                  <button className="btn small ghost" onClick={exportHistory}>Export JSON</button>
                  <button className="btn small ghost" onClick={() => { setHistory([]); try { localStorage.removeItem(LS_KEY); } catch {} }}>Clear history</button>
                </div>
              </>
            )}
          </section>

          <section className="card" aria-label="Sample answers">
            <h2>Strong vs weak</h2>
            <p className="sub">Same question, two answers. Score both above and compare the rubric.</p>
            <p className="meta"><b>Q:</b> {SAMPLES.strong.question}</p>
            <div className="timerbar">
              <button className="btn small" onClick={() => setSample(sample === "strong" ? null : "strong")}>Strong answer</button>
              <button className="btn small ghost" onClick={() => setSample(sample === "weak" ? null : "weak")}>Weak answer</button>
            </div>
            {sample && <div className={`sample ${sample}`}>{SAMPLES[sample].text}</div>}
          </section>

          <section className="card" aria-label="How scoring works">
            <h2>How scoring works</h2>
            <details><summary>The rubric</summary>
              <ul className="tight">{DIMENSIONS.map((d) => <li key={d.id}><b>{d.label}:</b> {d.hint}</li>)}</ul>
            </details>
            <details><summary>Mock vs Claude scoring</summary>
              <p className="sub">By default this app runs a transparent text-signal heuristic — structure markers,
                specificity, numbers, AI vocabulary, clarity — labelled <b>mock</b> on every result.
                If the server has your own <code>ANTHROPIC_API_KEY</code>, Claude scores against the same
                rubric instead. Neither mode judges factual correctness perfectly, and neither predicts
                whether a real panel will hire you.</p>
            </details>
            <details><summary>Honest limits</summary>
              <ul className="tight">
                <li>Keyword-aware heuristics can be gamed — use it for structure and completeness, not as truth.</li>
                <li>No live voice, body language, or whiteboard assessment; paste a transcript instead.</li>
                <li>Question bank is original practice material, not leaked questions from any company.</li>
                <li>History lives in this browser only. Clearing site data deletes it — export JSON to keep it.</li>
              </ul>
            </details>
          </section>
        </aside>
      </div>

      <section className="card" aria-label="Pricing hypothesis">
        <h2>Pricing hypothesis <span className="mode">to validate — not charging</span></h2>
        <p className="sub">A hypothesis to test with real PMs before building payments: would candidates pay
          €9–19/month during an active job search? Nothing here takes money today.</p>
        <div className="pricing">
          <div className="price"><h3>Practice</h3><div className="amt">€0</div>
            <ul className="tight"><li>Full question bank</li><li>Mock rubric scoring</li><li>Local progress history</li></ul></div>
          <div className="price hot"><h3>Coach</h3><div className="amt">€12<small>/month</small></div>
            <ul className="tight"><li>Claude-scored feedback</li><li>Follow-up drills per weak dimension</li><li>Company-style question packs</li></ul></div>
          <div className="price"><h3>Intensive</h3><div className="amt">€19<small>/month</small></div>
            <ul className="tight"><li>Everything in Coach</li><li>Weekly mock-panel simulation</li><li>Answer rewrite comparisons</li></ul></div>
        </div>
        <p className="meta">Validation plan: 10–15 PMs in active search, measure repeat practice in week 2 and
          willingness to pay at €9 vs €12 vs €19 before building checkout.</p>
      </section>

      <footer>
        Interview Coach AI — a local practice product. Mock scores measure visible answer signals, not
        correctness or hiring outcomes. Built with Next.js; optional Claude scoring uses only a key you
        set yourself in server environment variables.
      </footer>
    </div>
  );
}

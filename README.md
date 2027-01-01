# Interview Coach AI — PM / AI PM interview practice

A quality-grade Next.js practice product, live public beta at https://ai-interview-coach-sooty-omega.vercel.app (pre-revenue; pricing hypothesis only, not charging): timed PM and AI Product Manager
interview questions with a transparent scoring rubric, specific feedback, an
improved answer outline, a probing follow-up question, and progress history
stored in your own browser.

**Status: live public beta, pre-revenue. No accounts; no real payments; no secrets in this repo.** Mock scoring fallback is labelled when Claude is unavailable; a rubric score does not predict hiring.

## Who it is for

- Product Managers and AI Product Managers preparing for interviews at large
  companies (500+ employees), top-tech/FAANG-type firms, enterprise/fintech,
  scale-ups, or startups — especially candidates whose strength is real delivery
  experience but who need structure, quantification, and AI-judgement language
  under time pressure.
- Career switchers into AI PM who need to practise evals/guardrails/cost
  reasoning out loud, not just read about it.

## What it does

1. **Target select** — role (PM → Staff/Principal, incl. AI PM variants),
   company type, and level. The rubric weighting adapts (AI knowledge counts
   more for AI roles/questions).
2. **Question bank** — 20 original questions, 4 each across **Product Sense,
   AI Strategy, Metrics, Execution, Behavioural (STAR)**, each with a difficulty,
   target minutes, context hint, strong-answer outline, and follow-ups.
   "Surprise me" shuffles across categories.
3. **Timed answer** — start/pause/reset timer with over-time warning, word
   count, and an optional **voice-transcript paste** box (use your phone's
   voice-to-text; no audio is recorded or uploaded).
4. **Scoring rubric** — five dimensions, each 0–100 with a plain-English hint:
   Structure, Depth, Metrics, AI Knowledge, Communication, plus an overall score.
5. **Feedback** — verdict, strengths, specific gaps, an improved answer outline,
   and a **follow-up question** chosen to probe your weakest dimension
   ("Answer the follow-up" appends it and restarts the clock).
6. **Sample answers** — a strong and a weak answer to the same AI-strategy
   question; load either into the answer box and score it to calibrate.
7. **Progress history** — every scored attempt (score, category, role, time,
   mode) in `localStorage`, with average/best, a bar trend, JSON export, and clear.
8. **Pricing hypothesis** — €0 / €12 / €19 per month tiers shown in-app as a
   hypothesis to validate (€9–19 range), explicitly not charging.

## How success is measured

For the user (practice): rising average score per category over attempts,
answers landing in 180–400 words within the target minutes, and gaps closing
(e.g. metrics dimension moving from <50 to >70).

For the product (validation, before any charging): 10–15 PMs in active job
search try it; measure week-2 repeat practice, completion of a follow-up drill,
and willingness to pay at €9 vs €12 vs €19/month. Only then build checkout,
login, and persistent credits. A score in this app is **not** a hiring
prediction and must never be marketed as one.

## Steps to run (local)

```bash
cd ~/workspace/interview-coach-ai-app
npm install
npm test          # node:test scoring + question-bank tests
npm run build     # production build
npm run dev       # http://localhost:3000
# or: npm start   # serve the production build
```

Optional Claude scoring (your key, your cost, server-side only):

```bash
cp .env.example .env.local   # then put YOUR key in .env.local — never commit it
# ANTHROPIC_API_KEY=...      # unset = mock scoring, fully functional
# ANTHROPIC_MODEL=claude-sonnet-5-6
```

## Tech stack

- **Next.js 15 + React 19** (App Router), plain JavaScript, no UI framework —
  custom CSS (warm coral/plum theme, responsive to mobile).
- `lib/questions.js` — question bank, categories, roles, sample answers.
- `lib/scoring.js` — deterministic heuristic scorer + AI-result validation.
- `app/api/score/route.js` — scoring endpoint; mock by default, Claude when
  `ANTHROPIC_API_KEY` is set in the server environment, mock fallback on any
  API failure. The key never reaches the browser.
- `app/page.js` — the whole practice UI; history in `localStorage` only.
- `tests/scoring.test.mjs` — `node --test` suite (no extra dependencies).

## How it works

1. You pick a target and a question, start the timer, and write (or paste a
   transcript of) your spoken answer.
2. The browser POSTs the answer to `/api/score`.
3. **Mock mode (default):** a transparent text-signal heuristic inspects visible
   signals — structure markers (first/second/finally, STAR), depth terms
   (segments, trade-offs, risks, experiments), numbers and metric vocabulary,
   AI vocabulary (evals, golden sets, guardrails, human oversight, drift,
   inference cost), and communication (sentence length, filler, length) — and
   produces dimension scores, strengths/gaps tied to what is actually present
   or missing, the question's strong-answer outline, and a follow-up probing
   the weakest dimension. Every mock result is labelled "Mock scoring".
4. **Claude mode (optional):** with your own key set server-side, Claude scores
   the same rubric and returns the same JSON shape, validated and clamped
   before display, labelled "Scored by Claude (your key)".
5. The attempt is saved to local progress history; nothing leaves the browser
   except, in Claude mode, the answer text sent to Anthropic's API.

## Costs

- Local/mock mode: **€0** — no API calls, no accounts.
- Claude mode: pay-per-use on your own Anthropic key; one scoring call is a
  short prompt + ≤1,400 output tokens, i.e. typically a fraction of a cent to a
  few cents depending on model. Set a spend limit in your Anthropic console.
- Hosting (if you later choose to deploy): a free-tier Next.js host is enough
  for a beta; that decision, plus login/payments/legal pages, is deliberately
  out of scope here.

## Honest limits

- **Mock scoring does not judge correctness.** It measures visible answer
  signals and can be gamed by keyword stuffing. Use it for structure,
  completeness, and quantification habits — not as truth about answer quality.
- **No score here predicts an interview outcome.** Real panels judge depth of
  experience, judgement in dialogue, and fit; this app cannot.
- No live voice recognition, body-language, whiteboard, or case-interview
  simulation. Transcript paste is the voice path.
- The question bank is original practice material — not leaked or real
  questions from any company, and company types are generic archetypes.
- History is browser-local: clearing site data deletes it (export JSON to keep).
- Claude mode sends your answer text to Anthropic; do not paste confidential
  employer material into any scorer, mock or AI.
- Pricing is a hypothesis to validate with real users, not a live offer.

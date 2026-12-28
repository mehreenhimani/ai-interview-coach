// Deterministic heuristic scorer ("mock" mode).
// It inspects visible signals in the answer text only — structure markers,
// specificity, numbers/metrics, AI vocabulary, clarity. It is a practice aid,
// NOT a judgement of correctness and NOT a prediction of any interview outcome.
// When ANTHROPIC_API_KEY is set server-side, /api/score asks Claude instead and
// labels the result accordingly; this scorer remains the offline fallback.

export const DIMENSIONS = [
  { id: "structure", label: "Structure", hint: "Clear opening, ordered points, a close. STAR for behavioural." },
  { id: "depth", label: "Depth", hint: "Specifics, trade-offs, risks, alternatives — not slogans." },
  { id: "metrics", label: "Metrics", hint: "Numbers, baselines, targets, guardrails." },
  { id: "aiKnowledge", label: "AI knowledge", hint: "Evals, guardrails, data, cost/latency, human oversight." },
  { id: "communication", label: "Communication", hint: "Concise, concrete, owned in first person where it matters." },
];

const clamp = (n, lo = 4, hi = 97) => Math.max(lo, Math.min(hi, Math.round(n)));
const countHits = (text, terms) => terms.reduce((s, t) => s + (text.includes(t) ? 1 : 0), 0);

const STRUCTURE_MARKERS = ["first", "second", "third", "finally", "in summary", "to summarise", "to summarize", "my approach", "i would start", "then i", "the trade-off", "tradeoff", "on the other hand", "however", "because", "therefore", "so that"];
const STAR_MARKERS = ["situation", "task", "action", "result", "the outcome", "as a result", "i owned", "my role"];
const DEPTH_TERMS = ["segment", "user research", "interview", "prototype", "experiment", "a/b", "trade-off", "tradeoff", "risk", "alternative", "priorit", "roadmap", "stakeholder", "constraint", "fallback", "rollback", "edge case", "assumption", "validate", "pilot", "phase", "non-goal", "kill criteria", "decide", "evidence"];
const METRIC_TERMS = ["retention", "conversion", "activation", "churn", "nps", "revenue", "cost per", "latency", "precision", "recall", "accuracy", "override rate", "escalation", "guardrail", "baseline", "target", "north star", "dau", "mau", "wau", "p95", "error rate", "adoption", "engagement", "support ticket", "handling time", "willingness to pay"];
const AI_TERMS = ["llm", "rag", "retrieval", "embedding", "fine-tun", "prompt", "evaluation", "eval", "golden set", "golden case", "llm-as-judge", "hallucination", "guardrail", "human in the loop", "human-in-the-loop", "human approval", "human sign-off", "audit trail", "drift", "inference cost", "token", "latency", "model", "training data", "labelled", "labeled", "refusal", "escalat", "faithfulness", "regression", "compliance", "explainab"];
const FILLERS = ["really", "very", "just", "basically", "actually", "stuff", "things", "everywhere", "the future", "move fast", "overthink", "synergy", "leverage ai", "cutting-edge", "revolutionary"];

export function analyseAnswer({ answer = "", question = null, category = "", role = "", level = "" } = {}) {
  const raw = String(answer || "").trim();
  const text = " " + raw.toLowerCase() + " ";
  const words = raw ? raw.split(/\s+/).filter(Boolean) : [];
  const wc = words.length;
  const sentences = raw.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const paragraphs = raw.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const numbers = (raw.match(/\d+(\.\d+)?\s?(%|x|×|k|m|€|\$|days?|weeks?|months?|users?|cases?)?/gi) || []).length;
  const firstPerson = (text.match(/\bi\b|\bmy\b/g) || []).length;
  const isBehavioural = category === "behavioural";
  const isAI = category === "ai-strategy" || /ai|llm|model/i.test(role);

  // --- Structure ---
  let structure = 22 + countHits(text, STRUCTURE_MARKERS) * 6 + Math.min(paragraphs.length - 1, 3) * 7;
  if (isBehavioural) structure += countHits(text, STAR_MARKERS) * 7;
  if (wc >= 120) structure += 10; if (wc < 50) structure -= 14;
  if (sentences.length >= 5) structure += 6;

  // --- Depth ---
  let depth = 18 + countHits(text, DEPTH_TERMS) * 5;
  if (wc >= 180 && wc <= 520) depth += 16; else if (wc >= 110) depth += 8; else if (wc < 60) depth -= 12;
  if (wc > 700) depth -= 8; // rambling is not depth

  // --- Metrics ---
  let metrics = 16 + countHits(text, METRIC_TERMS) * 6 + Math.min(numbers, 6) * 6;
  if (numbers === 0) metrics -= 10;
  if (/baseline|target|guardrail|rollback/.test(text)) metrics += 8;

  // --- AI knowledge ---
  let aiKnowledge = 20 + countHits(text, AI_TERMS) * 5;
  if (/eval|golden/.test(text) && /guardrail|human|audit|rollback/.test(text)) aiKnowledge += 12;
  if (!isAI) aiKnowledge = Math.max(aiKnowledge, 46 + countHits(text, AI_TERMS) * 4); // bonus dimension outside AI questions
  if (isAI && countHits(text, AI_TERMS) < 3) aiKnowledge -= 14;

  // --- Communication ---
  const avgSentence = sentences.length ? wc / sentences.length : wc;
  let communication = 46;
  if (avgSentence >= 10 && avgSentence <= 24) communication += 18;
  else if (avgSentence > 34) communication -= 14;
  else if (avgSentence > 0 && avgSentence < 7) communication -= 8;
  communication -= countHits(text, FILLERS) * 4;
  if (wc >= 130 && wc <= 480) communication += 14;
  if (wc < 50) communication -= 18;
  if (wc > 650) communication -= 12;
  if (isBehavioural && firstPerson >= 4) communication += 8;
  if (isBehavioural && firstPerson < 2) communication -= 10;

  const scores = {
    structure: clamp(structure), depth: clamp(depth), metrics: clamp(metrics),
    aiKnowledge: clamp(aiKnowledge), communication: clamp(communication),
  };
  const overall = clamp(
    scores.structure * 0.22 + scores.depth * 0.26 + scores.metrics * 0.2 +
    scores.aiKnowledge * (isAI ? 0.18 : 0.1) + scores.communication * (isAI ? 0.14 : 0.22)
  );

  // --- Strengths & gaps (specific, tied to what is/isn't in the text) ---
  const strengths = [], gaps = [];
  if (scores.structure >= 65) strengths.push("Clear structure — an interviewer can follow your order of thinking.");
  else gaps.push(isBehavioural ? "Use STAR explicitly: Situation → Task → Action → Result, with your own role named." : "Open with your approach in one line, then number your points (first / second / finally).");
  if (scores.depth >= 65) strengths.push("Good depth: specifics, trade-offs or risks instead of slogans.");
  else gaps.push("Add depth: one concrete segment/user, one trade-off you accept, and one risk with a mitigation.");
  if (numbers >= 2 && scores.metrics >= 60) strengths.push("Quantified — numbers make your claims checkable.");
  else gaps.push("Quantify: add a baseline, a target, and one guardrail metric (what must not get worse).");
  if (isAI && scores.aiKnowledge >= 65) strengths.push("Credible AI judgement: evaluation, guardrails or human oversight mentioned.");
  if (isAI && scores.aiKnowledge < 60) gaps.push("Show AI judgement: golden evaluation set, guardrails/refusal, human oversight, drift and inference cost.");
  if (!isAI && countHits(text, AI_TERMS) >= 3) strengths.push("AI angle included where it genuinely helps, not as decoration.");
  if (scores.communication >= 68) strengths.push("Concise and concrete — sounds like a person who ships.");
  if (wc < 90) gaps.push(`Too short (${wc} words). Aim for roughly 180–400 words spoken in ${question?.minutes || 6}–8 minutes.`);
  if (wc > 650) gaps.push(`Too long (${wc} words). Interviewers score clarity; cut to the decisions and evidence.`);
  if (countHits(text, FILLERS) >= 3) gaps.push("Cut filler and hype words — replace each with a fact, a number, or a decision.");
  if (isBehavioural && firstPerson < 3) gaps.push("Say what YOU did. “We” hides your contribution; interviewers hire a person, not a team.");
  if (!strengths.length) strengths.push("You attempted the question — now rebuild it on the outline below and re-score.");
  if (!gaps.length) gaps.push("Strong across the rubric. Practise saying it aloud within the time limit, then take the follow-up.");

  const verdict = overall >= 80 ? "Strong — interview-ready shape. Keep it this tight out loud."
    : overall >= 65 ? "Solid base. Fix the gaps below and this becomes a strong answer."
    : overall >= 48 ? "Developing. Rebuild on the outline, add numbers, and re-score."
    : "Not yet. Use the outline below, write 180–400 words, and score again.";

  const outline = question?.outline?.length ? question.outline : [
    "Clarify the user, goal and constraints in one line",
    "State your approach and the order you will cover it",
    "Give specifics: segment, options, trade-off you accept",
    "Define success metrics plus one guardrail",
    "Close with risks, validation, and what you would do first",
  ];

  const weakest = Object.entries(scores).sort((a, b) => a[1] - b[1])[0][0];
  const followUps = question?.followUps?.length ? question.followUps : ["What evidence would change your mind?"];
  const followUp = followUps[Math.min(followUps.length - 1, ["structure", "depth", "metrics", "aiKnowledge", "communication"].indexOf(weakest) % followUps.length)];

  return {
    mode: "mock", overall, scores, verdict, strengths, gaps, outline, followUp,
    weakest, wordCount: wc, level, role,
    note: "Mock scoring: a transparent text-signal heuristic (structure markers, specificity, numbers, AI vocabulary, clarity). It does not judge correctness and does not predict any interview outcome.",
  };
}

export function validateAiResult(obj, fallback) {
  if (!obj || typeof obj !== "object") return null;
  const s = obj.scores || {};
  const scores = {};
  for (const d of DIMENSIONS) {
    const v = Number(s[d.id]);
    if (!Number.isFinite(v)) return null;
    scores[d.id] = clamp(v, 0, 100);
  }
  const arr = (v, fb) => (Array.isArray(v) && v.length ? v.map(String).slice(0, 6) : fb);
  return {
    mode: "claude",
    overall: clamp(Number(obj.overall) || Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / 5), 0, 100),
    scores,
    verdict: String(obj.verdict || fallback.verdict),
    strengths: arr(obj.strengths, fallback.strengths),
    gaps: arr(obj.gaps, fallback.gaps),
    outline: arr(obj.outline, fallback.outline),
    followUp: String(obj.followUp || fallback.followUp),
    weakest: Object.entries(scores).sort((a, b) => a[1] - b[1])[0][0],
    wordCount: fallback.wordCount,
    note: "Scored by Claude via your own ANTHROPIC_API_KEY. Still a practice aid — not a prediction of any interview outcome.",
  };
}

// Anthropic tool-use structured output: forcing this tool makes Claude return
// typed fields in a tool_use block instead of free-text JSON we must repair.
const scoreField = { type: "integer", minimum: 0, maximum: 100 };
const stringList = (minItems, maxItems) => ({
  type: "array", minItems, maxItems, items: { type: "string" },
});
export const SCORE_ANSWER_TOOL = {
  name: "score_answer",
  description: "Return the structured interview-answer score. Call this exactly once with every field filled from the candidate answer only.",
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["overall", "scores", "verdict", "strengths", "gaps", "outline", "followUp"],
    properties: {
      overall: scoreField,
      scores: {
        type: "object",
        additionalProperties: false,
        required: DIMENSIONS.map((d) => d.id),
        properties: Object.fromEntries(DIMENSIONS.map((d) => [d.id, scoreField])),
      },
      verdict: { type: "string", description: "One sentence." },
      strengths: stringList(1, 6),
      gaps: stringList(1, 6),
      outline: stringList(4, 5),
      followUp: { type: "string", description: "One probing follow-up question." },
    },
  },
};

export function extractScoreToolInput(data) {
  const block = (data?.content || []).find(
    (c) => c?.type === "tool_use" && c?.name === "score_answer" && c?.input && typeof c.input === "object"
  );
  return block ? block.input : null;
}

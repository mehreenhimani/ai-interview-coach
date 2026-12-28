import { NextResponse } from "next/server";
import { QUESTIONS } from "../../../lib/questions.js";
import { analyseAnswer, validateAiResult, SCORE_ANSWER_TOOL, extractScoreToolInput } from "../../../lib/scoring.js";

export const runtime = "nodejs";

// Scoring endpoint.
// - No ANTHROPIC_API_KEY  -> transparent mock (heuristic) scoring, labelled "mock".
// - Key present server-side -> Claude scores via forced tool-use structured
//   output (score_answer schema), labelled "claude". Any failure (HTTP error,
//   missing tool_use block, invalid fields) falls back to mock and says so.
//   The key is never sent to the browser.
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const answer = String(body.answer || "").slice(0, 12000);
  if (answer.trim().split(/\s+/).filter(Boolean).length < 8) {
    return NextResponse.json({ error: "Write at least a few sentences (8+ words) before scoring." }, { status: 400 });
  }
  const question = QUESTIONS.find((q) => q.id === body.questionId) || null;
  const category = question?.category || String(body.category || "");
  const role = String(body.role || "Product Manager");
  const level = String(body.level || "Senior");
  const companyType = String(body.companyType || "");
  const promptText = question?.prompt || String(body.prompt || "Interview question");
  const mock = analyseAnswer({ answer, question, category, role, level });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ ...mock, prompt: promptText });

  try {
    const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model, max_tokens: 1400,
        system: "You are a strict but fair PM/AI-PM interview coach. Score only what is in the answer. Never invent experience for the candidate. Always call the score_answer tool exactly once with the full structured result.",
        tools: [SCORE_ANSWER_TOOL],
        tool_choice: { type: "tool", name: "score_answer" },
        messages: [{
          role: "user",
          content: `Role: ${role} (${level}) at ${companyType || "a large company"}. Category: ${category}.\nQuestion: ${promptText}\nCandidate answer:\n"""\n${answer}\n"""\nScore structure, depth, metrics, aiKnowledge and communication (each 0-100), give a one-sentence verdict, strengths, specific actionable gaps, a 4-5 step improved answer outline, and one probing follow-up question. Return it all via the score_answer tool.`,
        }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = await res.json();
    const ai = validateAiResult(extractScoreToolInput(data), mock);
    if (!ai) throw new Error("Unusable AI response");
    return NextResponse.json({ ...ai, prompt: promptText });
  } catch (err) {
    return NextResponse.json({ ...mock, prompt: promptText, note: `Claude scoring unavailable (${String(err.message || err).slice(0, 120)}), so this is mock heuristic scoring. It does not judge correctness or predict interview outcomes.` });
  }
}

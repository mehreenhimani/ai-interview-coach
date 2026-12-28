import { NextResponse } from "next/server";
import { QUESTIONS } from "../../../lib/questions.js";
import { analyseAnswer, validateAiResult } from "../../../lib/scoring.js";

export const runtime = "nodejs";

// Scoring endpoint.
// - No ANTHROPIC_API_KEY  -> transparent mock (heuristic) scoring, labelled "mock".
// - Key present server-side -> Claude scores against the same rubric, labelled "claude".
//   Any failure falls back to mock and says so. The key is never sent to the browser.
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
        system: "You are a strict but fair PM/AI-PM interview coach. Score only what is in the answer. Never invent experience for the candidate. Reply with JSON only, no markdown fences.",
        messages: [{
          role: "user",
          content: `Role: ${role} (${level}) at ${companyType || "a large company"}. Category: ${category}.\nQuestion: ${promptText}\nCandidate answer:\n"""\n${answer}\n"""\nReturn JSON: {"overall":0-100,"scores":{"structure":0-100,"depth":0-100,"metrics":0-100,"aiKnowledge":0-100,"communication":0-100},"verdict":"one sentence","strengths":["..."],"gaps":["specific, actionable"],"outline":["improved answer outline, 4-5 steps"],"followUp":"one probing follow-up question"}`,
        }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = await res.json();
    const text = (data.content || []).map((c) => c.text || "").join("");
    let raw=text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1).replace(/```json|```/g,"").replace(/,\s*([}\]])/g,"$1");
    let parsed; try{parsed=JSON.parse(raw)}catch{raw=raw.replace(/([0-9])\s*"/g,'$1,"').replace(/"\s*"/g,'","'); parsed=JSON.parse(raw)}
    const ai = validateAiResult(parsed, mock);
    if (!ai) throw new Error("Unusable AI response");
    return NextResponse.json({ ...ai, prompt: promptText });
  } catch (err) {
    return NextResponse.json({ ...mock, prompt: promptText, note: `Claude scoring unavailable (${String(err.message || err).slice(0, 120)}), so this is mock heuristic scoring. It does not judge correctness or predict interview outcomes.` });
  }
}

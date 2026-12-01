import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";
import type { AiReview, AtsReport } from "./types";

/** Optional, explicit-consent review. Resume content is sent only from this call. */
export async function reviewResumeWithAi(report: AtsReport): Promise<AiReview> {
  if (!env.anthropicApiKey) throw new Error("AI review is not configured");
  const client = new Anthropic({ apiKey: env.anthropicApiKey });
  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001", max_tokens: 1800,
    system: "Review resume text. Do not invent experience, metrics, skills, or credentials. Return only valid JSON with keys overall (string), strengths (string[]), grammar ({original,corrected,explanation}[]), rewrites ({original,improved,why}[]), summarySuggestion (string), missingKeywords (string[]). Keep suggestions grounded in supplied text. For missing results use [add the result].",
    messages: [{ role: "user", content: `Resume text:\n${report.text.slice(0, 30000)}\n\nDeterministic issues:\n${JSON.stringify(report.issues.slice(0, 30))}\n\nJob match:\n${JSON.stringify(report.match ?? null)}` }],
  });
  const raw = response.content.find((c) => c.type === "text")?.text ?? "";
  const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")) as AiReview;
  if (!parsed || typeof parsed.overall !== "string" || !Array.isArray(parsed.grammar) || !Array.isArray(parsed.rewrites)) throw new Error("AI review returned an invalid response");
  return parsed;
}

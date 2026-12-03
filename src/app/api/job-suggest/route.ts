import { NextResponse, type NextRequest } from "next/server";
import { suggestKeywords, suggestLocations } from "@/lib/services/job-suggest";
import { rateLimit } from "@/lib/rate-limit";
import { RateLimitError } from "@/lib/errors";

/**
 * GET /api/job-suggest?field=keyword|location&q=…[&limit=8]
 * Type-ahead for the header job search. Built from public open jobs only, so it is public.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const field = p.get("field");
  if (field !== "keyword" && field !== "location") return NextResponse.json({ error: "field must be keyword or location" }, { status: 400 });
  const q = (p.get("q") ?? "").slice(0, 80);
  const limit = Math.min(12, Math.max(1, Number(p.get("limit")) || 8));
  try {
    rateLimit(`job-suggest:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "na"}`, 240);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    throw e;
  }
  const items = field === "keyword" ? await suggestKeywords(q, limit) : await suggestLocations(q, limit);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=60" } });
}

import { NextResponse, type NextRequest } from "next/server";
import { suggestCompanies, suggestKeywords, suggestLocations } from "@/lib/services/job-suggest";
import { rateLimit } from "@/lib/rate-limit";
import { RateLimitError } from "@/lib/errors";

/**
 * GET /api/job-suggest?field=keyword|location|company&q=…[&kind=jobs|internships][&limit=8]
 * Suggestions contain public job data or verified company names only.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const field = p.get("field");
  if (field !== "keyword" && field !== "location" && field !== "company") return NextResponse.json({ error: "field must be keyword, location, or company" }, { status: 400 });
  const kind = p.get("kind") === "internships" ? "internships" : p.get("kind") === "jobs" ? "jobs" : undefined;
  const q = (p.get("q") ?? "").slice(0, 80);
  const limit = Math.min(12, Math.max(1, Number(p.get("limit")) || 8));
  try {
    rateLimit(`job-suggest:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "na"}`, 240);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    throw e;
  }
  const items = field === "keyword" ? await suggestKeywords(q, limit, kind) : field === "location" ? await suggestLocations(q, limit, kind) : await suggestCompanies(q, limit);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=60" } });
}

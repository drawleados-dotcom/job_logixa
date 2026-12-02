import { NextResponse, type NextRequest } from "next/server";
import { searchPlaces, type PlaceKind } from "@/lib/places";
import { rateLimit } from "@/lib/rate-limit";
import { RateLimitError } from "@/lib/errors";

/**
 * GET /api/places?kind=city|college|university&q=…[&cc=IN][&limit=8]
 * Type-ahead for the sign-up form, profile and job preferences. Public (sign-up needs it) and
 * read-only; the lists are static, so answers are cacheable.
 */
const KINDS: PlaceKind[] = ["city", "college", "university"];

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const kind = p.get("kind") as PlaceKind;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: "kind must be city, college or university" }, { status: 400 });
  const q = (p.get("q") ?? "").slice(0, 80);
  const limit = Math.min(20, Math.max(1, Number(p.get("limit")) || 8));
  try {
    rateLimit(`places:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "na"}`, 240);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    throw e;
  }
  const items = searchPlaces(kind, q, { limit, preferCountry: p.get("cc") ?? "IN" });
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=86400" } });
}

import { NextResponse, type NextRequest } from "next/server";
import { normalizePlace, searchPlaces, type PlaceKind } from "@/lib/places";
import { searchApprovedInstitutions } from "@/lib/services/institutions";
import { rateLimit } from "@/lib/rate-limit";
import { RateLimitError } from "@/lib/errors";

/**
 * GET /api/places?kind=city|college|university&q=…[&cc=IN][&limit=8]
 * Type-ahead for the sign-up form, profile and job preferences. Public (sign-up needs it) and
 * read-only. Colleges and universities include the names admins approved (first); the rest of the lists
 * are static, so answers are cached for an hour.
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
  const listed = searchPlaces(kind, q, { limit, preferCountry: p.get("cc") ?? "IN" });
  const approved = kind === "city" ? [] : await searchApprovedInstitutions(kind === "college" ? "COLLEGE" : "UNIVERSITY", q, limit);
  const seen = new Set(approved.map((a) => normalizePlace(a.name)));
  const items = [...approved, ...listed.filter((l) => !seen.has(normalizePlace(l.name)))].slice(0, limit);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=3600" } });
}

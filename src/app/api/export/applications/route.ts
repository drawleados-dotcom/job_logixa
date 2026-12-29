import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/lib/auth/current";
import { applicationsCsvRows, parseRange } from "@/lib/services/analytics";
import { toActionError } from "@/lib/action";
import { exportResponse } from "@/lib/export";

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const range = parseRange(sp, 3650);
  if (range.from > range.to) return NextResponse.json({ error: "The From date is later than the To date" }, { status: 400 });
  try {
    const rows = await applicationsCsvRows(await getActor(), { jobId: sp.jobId || undefined, range });
    return exportResponse(rows, "applications", sp.format);
  } catch (e) {
    const err = toActionError(e);
    return NextResponse.json({ error: err.error }, { status: err.code === "UNAUTHORIZED" ? 401 : err.code === "NOT_FOUND" ? 404 : 403 });
  }
}

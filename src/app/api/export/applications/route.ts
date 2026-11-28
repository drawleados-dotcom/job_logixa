import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/lib/auth/current";
import { applicationsCsvRows, parseRange } from "@/lib/services/analytics";
import { toActionError } from "@/lib/action";
import { toCsv } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  try {
    const rows = await applicationsCsvRows(await getActor(), { jobId: sp.jobId || undefined, range: parseRange(sp, 3650) });
    return new NextResponse(toCsv(rows) || "no data\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="applications-${new Date().toISOString().slice(0, 10)}.csv"` } });
  } catch (e) {
    const err = toActionError(e);
    return NextResponse.json({ error: err.error }, { status: err.code === "UNAUTHORIZED" ? 401 : err.code === "NOT_FOUND" ? 404 : 403 });
  }
}

import { NextResponse } from "next/server";
import { getActor } from "@/lib/auth/current";
import { collegeStudentsCsvRows } from "@/lib/services/analytics";
import { toActionError } from "@/lib/action";
import { toCsv } from "@/lib/utils";

export async function GET() {
  try {
    const rows = await collegeStudentsCsvRows(await getActor());
    return new NextResponse(toCsv(rows) || "no data\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="placement-report-${new Date().toISOString().slice(0, 10)}.csv"` } });
  } catch (e) {
    return NextResponse.json({ error: toActionError(e).error }, { status: 403 });
  }
}

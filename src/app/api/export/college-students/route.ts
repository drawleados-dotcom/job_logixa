import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/lib/auth/current";
import { collegeStudentsCsvRows } from "@/lib/services/analytics";
import { toActionError } from "@/lib/action";
import { exportResponse } from "@/lib/export";

export async function GET(req: NextRequest) {
  try {
    const rows = await collegeStudentsCsvRows(await getActor());
    return exportResponse(rows, "placement-report", req.nextUrl.searchParams.get("format"));
  } catch (e) {
    return NextResponse.json({ error: toActionError(e).error }, { status: 403 });
  }
}

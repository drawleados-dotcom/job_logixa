import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/lib/auth/current";
import { studentApplicationRows } from "@/lib/services/applications";
import { toActionError } from "@/lib/action";
import { exportResponse } from "@/lib/export";

/** A student's own application history. */
export async function GET(req: NextRequest) {
  try {
    return await exportResponse(await studentApplicationRows(await getActor()), "my-applications", req.nextUrl.searchParams.get("format"));
  } catch (e) {
    const err = toActionError(e);
    return NextResponse.json({ error: err.error }, { status: err.code === "UNAUTHORIZED" ? 401 : 403 });
  }
}

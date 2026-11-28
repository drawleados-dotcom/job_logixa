import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/lib/auth/current";
import { adminReportRows, ADMIN_REPORTS, parseRange } from "@/lib/services/analytics";
import { toActionError } from "@/lib/action";
import { exportResponse } from "@/lib/export";
import { audit } from "@/lib/audit";

/** Platform reports for admins: /api/export/admin?report=users|organizations|applications|placements&from=&to=&format=csv|xlsx */
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  try {
    const actor = await getActor();
    const report = (ADMIN_REPORTS as readonly string[]).includes(sp.report ?? "") ? (sp.report as (typeof ADMIN_REPORTS)[number]) : "applications";
    const rows = await adminReportRows(actor, report, parseRange(sp, 3650));
    await audit({ actorId: actor!.id, action: "report.exported", entityType: "Report", entityId: report, meta: { rows: rows.length, from: sp.from ?? null, to: sp.to ?? null, format: sp.format ?? "csv" } });
    return exportResponse(rows, `logixa-${report}`, sp.format);
  } catch (e) {
    const err = toActionError(e);
    return NextResponse.json({ error: err.error }, { status: err.code === "UNAUTHORIZED" ? 401 : 403 });
  }
}

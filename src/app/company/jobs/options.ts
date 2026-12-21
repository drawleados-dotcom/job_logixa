import { db } from "@/lib/db";
import { getAllSettings } from "@/lib/services/settings";
import { jobApprovalRequired } from "@/lib/services/org-approval";

export async function jobFormOptions(orgId: string) {
  const [colleges, drives, settings, approvalRequired] = await Promise.all([
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.driveCompany.findMany({ where: { companyId: orgId, status: "ACCEPTED", drive: { status: { in: ["DRAFT", "PUBLISHED", "ONGOING"] } } }, include: { drive: { include: { college: { select: { name: true } } } } } }),
    getAllSettings(),
    jobApprovalRequired(orgId),
  ]);
  return { colleges, drives: drives.map((d) => ({ id: d.driveId, name: `${d.drive.title} – ${d.drive.college.name}` })), degrees: settings.masterDegrees, approvalRequired };
}

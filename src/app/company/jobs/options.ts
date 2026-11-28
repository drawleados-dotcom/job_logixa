import { db } from "@/lib/db";

export async function jobFormOptions(orgId: string) {
  const [colleges, drives] = await Promise.all([
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.driveCompany.findMany({ where: { companyId: orgId, status: "ACCEPTED", drive: { status: { in: ["DRAFT", "PUBLISHED", "ONGOING"] } } }, include: { drive: { include: { college: { select: { name: true } } } } } }),
  ]);
  return { colleges, drives: drives.map((d) => ({ id: d.driveId, name: `${d.drive.title} – ${d.drive.college.name}` })) };
}

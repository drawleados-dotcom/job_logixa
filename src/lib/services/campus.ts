import type { Prisma } from "@prisma/client";
import { startOfDay } from "date-fns";
import { db } from "../db";
import type { Actor } from "../auth/actor";
import { requireOrg } from "../auth/guards";

/** Campus Recruitment (/company/drives): the figures above the drives, and finding colleges. */

const LIVE_DRIVE = { in: ["PUBLISHED", "ONGOING"] as ("PUBLISHED" | "ONGOING")[] };

export async function campusOverview(actor: Actor | null, now = new Date()) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const [partners, accepted, held] = await Promise.all([
    db.partnership.findMany({ where: { companyId: orgId, stage: "ACTIVE_PARTNER" }, select: { collegeId: true } }),
    db.driveCompany.findMany({ where: { companyId: orgId, status: "ACCEPTED" }, select: { driveId: true, drive: { select: { status: true, driveDate: true } } } }),
    db.interview.findMany({ where: { application: { job: { orgId } }, status: { not: "CANCELLED" } }, select: { mode: true, application: { select: { driveId: true } } } }),
  ]);
  const active = accepted.filter((d) => LIVE_DRIVE.in.includes(d.drive.status as "PUBLISHED" | "ONGOING"));
  // A student who registered for two drives counts once.
  const registered = accepted.length ? await db.driveRegistration.findMany({ where: { driveId: { in: accepted.map((d) => d.driveId) } }, select: { studentId: true }, distinct: ["studentId"] }) : [];
  return {
    partners: new Set(partners.map((p) => p.collegeId)).size,
    activeDrives: active.length,
    upcoming: active.filter((d) => d.drive.driveDate >= startOfDay(now)).length,
    registered: registered.length,
    // On campus, or for a candidate from a drive. Counted here: Prisma on MongoDB can't OR across a relation.
    interviews: held.filter((i) => i.mode === "CAMPUS" || i.application.driveId).length,
  };
}

export const COLLEGE_PAGE_SIZE = 12;

/** Verified colleges on Logixa, with this company's history at each. Only totals: no student is named here. */
export async function discoverColleges(actor: Actor | null, f: { q?: string; partner?: string; page?: number }) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const partnerships = await db.partnership.findMany({ where: { companyId: orgId, stage: "ACTIVE_PARTNER" }, select: { collegeId: true } });
  const partnerIds = new Set(partnerships.map((p) => p.collegeId));
  const q = f.q?.trim();
  const where: Prisma.OrganizationWhereInput = {
    type: "COLLEGE", status: "VERIFIED",
    ...(f.partner ? { id: { in: [...partnerIds] } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }, { state: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const page = Math.max(1, f.page ?? 1);
  const [colleges, total] = await Promise.all([
    db.organization.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * COLLEGE_PAGE_SIZE, take: COLLEGE_PAGE_SIZE, select: { id: true, name: true, city: true, state: true, accreditation: true, website: true, _count: { select: { departments: true } } } }),
    db.organization.count({ where }),
  ]);
  const ids = colleges.map((c) => c.id);
  const [students, applicants] = await Promise.all([
    db.studentProfile.findMany({ where: { collegeId: { in: ids }, collegeLinkStatus: "VERIFIED" }, select: { collegeId: true, openToRecruiters: true } }),
    db.application.findMany({ where: { job: { orgId }, student: { collegeId: { in: ids }, collegeLinkStatus: "VERIFIED" } }, select: { stage: true, studentId: true, student: { select: { collegeId: true } } } }),
  ]);
  return {
    total, page,
    colleges: colleges.map((c) => {
      const mine = applicants.filter((a) => a.student.collegeId === c.id);
      return {
        id: c.id, name: c.name, place: [c.city, c.state].filter(Boolean).join(", "), accreditation: c.accreditation, website: c.website, departments: c._count.departments,
        partner: partnerIds.has(c.id),
        students: students.filter((s) => s.collegeId === c.id).length,
        open: students.filter((s) => s.collegeId === c.id && s.openToRecruiters).length,
        applicants: new Set(mine.map((a) => a.studentId)).size,
        hired: new Set(mine.filter((a) => a.stage === "HIRED").map((a) => a.studentId)).size,
      };
    }),
  };
}

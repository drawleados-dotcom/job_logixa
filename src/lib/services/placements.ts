import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit, activity } from "../audit";
import { notify } from "../notify";
import { requireOrg, requireSuperAdmin } from "../auth/guards";
import { COLLEGE_STAFF_ROLES, PLACEMENT_ROLES } from "../permissions";
import type { Actor } from "../auth/actor";

/**
 * College-side placement tracking (requirement 7.2 "Offer and joining tracking", WF-09).
 * A college sees a student's applications when the application belongs to one of its campus
 * drives, or when the student consented to share their applications with the college.
 */
export function collegeVisibleApplications(collegeId: string): Prisma.ApplicationWhereInput {
  return {
    student: { collegeId, collegeLinkStatus: "VERIFIED" },
    OR: [{ drive: { collegeId } }, { student: { shareWithCollege: true } }],
  };
}

export async function listCollegePlacements(actor: Actor | null, f: { status?: string; department?: string; year?: string } = {}) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const where: Prisma.ApplicationWhereInput = {
    AND: [
      collegeVisibleApplications(orgId),
      { offer: { is: { status: { in: ["SENT", "ACCEPTED", "DECLINED"] } } } },
      ...(f.department ? [{ student: { departmentId: f.department } }] : []),
      ...(f.year ? [{ student: { graduationYear: Number(f.year) } }] : []),
      ...(f.status === "joined" ? [{ stage: "HIRED" as const }] : f.status === "accepted" ? [{ offer: { is: { status: "ACCEPTED" as const } }, stage: { not: "HIRED" as const } }] : f.status === "pending" ? [{ offer: { is: { status: "SENT" as const } } }] : f.status === "unverified" ? [{ stage: "HIRED" as const, placementVerifiedAt: null }] : []),
    ],
  };
  return db.application.findMany({
    where,
    orderBy: { stageChangedAt: "desc" },
    take: 300,
    include: {
      job: { select: { title: true, employmentType: true, org: { select: { name: true } } } },
      student: { select: { id: true, graduationYear: true, user: { select: { name: true } }, department: { select: { code: true } } } },
      offer: { select: { status: true, salary: true, currency: true, joiningDate: true, joinedAt: true, sentAt: true } },
      drive: { select: { title: true } },
    },
  });
}

export async function collegeUpcomingInterviews(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  return db.interview.findMany({
    where: { status: "SCHEDULED", scheduledAt: { gte: new Date() }, application: collegeVisibleApplications(orgId) },
    orderBy: { scheduledAt: "asc" },
    take: 50,
    include: { application: { include: { job: { select: { title: true, org: { select: { name: true } } } }, student: { select: { user: { select: { name: true } } } } } } },
  });
}

/** WF-09: the placement officer confirms a joined student's placement outcome. */
export async function verifyPlacement(actor: Actor | null, applicationId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const app = await db.application.findFirst({ where: { AND: [{ id: applicationId }, collegeVisibleApplications(orgId)] }, include: { job: { include: { org: true } }, student: true, offer: true } });
  if (!app) throw new NotFoundError("Placement");
  if (app.stage !== "HIRED") throw new AppError("Only joined (hired) candidates can be verified as placed");
  if (app.placementVerifiedAt) throw new AppError("This placement is already verified");
  await db.$transaction(async (tx) => {
    await tx.application.update({ where: { id: app.id }, data: { placementVerifiedAt: new Date(), placementVerifiedById: actor!.id } });
    if (app.job.employmentType !== "INTERNSHIP") await tx.studentProfile.update({ where: { id: app.studentId }, data: { placementStatus: "PLACED" } });
    await activity({ orgId, actorId: actor!.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "placement.verified", summary: `Verified placement of a student at ${app.job.org.name}` }, tx);
    await audit({ actorId: actor!.id, orgId, action: "placement.verified", entityType: "Application", entityId: app.id }, tx);
  });
  await notify({ userIds: [app.student.userId], type: "placement.verified", title: "Your placement is verified", body: `${actor!.org!.name} recorded your placement at ${app.job.org.name}.`, link: "/student/offers", email: false });
}

/** The college confirms (or clears) a student's academic record: CGPA, backlogs, batch, branch. */
export async function verifyAcademicRecord(actor: Actor | null, studentId: string, verified: boolean) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: COLLEGE_STAFF_ROLES });
  const s = await db.studentProfile.findFirst({ where: { id: studentId, collegeId: orgId, collegeLinkStatus: "VERIFIED" } });
  if (!s) throw new NotFoundError("Verified student");
  await db.studentProfile.update({ where: { id: s.id }, data: verified ? { academicVerifiedAt: new Date(), academicVerifiedById: actor!.id } : { academicVerifiedAt: null, academicVerifiedById: null } });
  await audit({ actorId: actor!.id, orgId, action: verified ? "college.academics_verified" : "college.academics_unverified", entityType: "StudentProfile", entityId: s.id });
  if (verified) await notify({ userIds: [s.userId], type: "college.academics_verified", title: "Academic record verified", body: `${actor!.org!.name} verified your academic details.`, link: "/student/profile?tab=academic", email: false });
}

/** Platform override (permission matrix: "Verify academics — Admin: Override"). Always audited with a reason. */
export async function adminOverrideAcademics(actor: Actor | null, studentId: string, verified: boolean, reason: string, ip?: string) {
  const admin = requireSuperAdmin(actor);
  if (reason.trim().length < 5) throw new AppError("Give a reason for the override");
  const s = await db.studentProfile.findUnique({ where: { id: studentId } });
  if (!s) throw new NotFoundError("Student");
  await db.studentProfile.update({ where: { id: s.id }, data: verified ? { academicVerifiedAt: new Date(), academicVerifiedById: admin.id } : { academicVerifiedAt: null, academicVerifiedById: null } });
  await audit({ actorId: admin.id, orgId: s.collegeId, action: verified ? "admin.override_academics_verified" : "admin.override_academics_cleared", entityType: "StudentProfile", entityId: s.id, meta: { reason: reason.trim() }, ip });
}

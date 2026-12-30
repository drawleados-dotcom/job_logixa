import type { DriveStatus, PlacementDrive, PlacementPolicy, StudentProfile } from "@prisma/client";
import { policyDriveReasons, policyFor } from "./placement-policy";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, requireStudent, PLACEMENT_ROLES, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { driveSchema, scheduleItemSchema, type DriveInput } from "../validation/college";
import { formatDate } from "../utils";
import { noticeText } from "./notices";
import { deadlinePassed } from "../job-status";

type DriveForElig = Pick<PlacementDrive, "collegeId" | "minCgpa" | "maxBacklogs" | "graduationYears"> & { departments: { departmentId: string }[] };
type StudentForElig = Pick<StudentProfile, "collegeId" | "collegeLinkStatus" | "placementEligible" | "placementStatus" | "departmentId" | "cgpa" | "activeBacklogs" | "graduationYear">;

export function checkDriveEligibility(drive: DriveForElig, s: StudentForElig, policy?: PlacementPolicy | null) {
  const reasons: string[] = [...policyDriveReasons(policy, s)];
  if (s.collegeId !== drive.collegeId || s.collegeLinkStatus !== "VERIFIED") reasons.push("Only verified students of the hosting college");
  if (!s.placementEligible) reasons.push("Marked not eligible for placements by your college");
  if (s.placementStatus === "OPTED_OUT") reasons.push("Opted out of placements");
  if (drive.departments.length && !drive.departments.some((d) => d.departmentId === s.departmentId)) reasons.push("Your department is not included");
  if (drive.minCgpa != null && (s.cgpa == null || Number(s.cgpa) < Number(drive.minCgpa))) reasons.push(`Minimum CGPA ${drive.minCgpa}`);
  if (drive.maxBacklogs != null && s.activeBacklogs > drive.maxBacklogs) reasons.push(`Max ${drive.maxBacklogs} active backlogs`);
  if (drive.graduationYears.length && (!s.graduationYear || !drive.graduationYears.includes(s.graduationYear))) reasons.push(`Batch ${drive.graduationYears.join("/")} only`);
  return { eligible: reasons.length === 0, reasons };
}

async function loadCollegeDrive(collegeId: string, driveId: string) {
  const d = await db.placementDrive.findFirst({ where: { id: driveId, collegeId }, include: { departments: true } });
  if (!d) throw new NotFoundError("Drive");
  return d;
}

export async function eligibleStudentsForDrive(drive: DriveForElig) {
  const policy = (await db.organization.findUnique({ where: { id: drive.collegeId }, select: { placementPolicy: true } }))?.placementPolicy ?? null;
  const students = await db.studentProfile.findMany({
    where: { collegeId: drive.collegeId, collegeLinkStatus: "VERIFIED", user: { status: { not: "SUSPENDED" } }, ...(drive.departments.length ? { departmentId: { in: drive.departments.map((d) => d.departmentId) } } : {}) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return students.filter((s) => checkDriveEligibility(drive, s, policy).eligible);
}

export async function createDrive(actor: Actor | null, input: DriveInput) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const v = driveSchema.parse(input);
  const depts = await db.department.count({ where: { orgId, id: { in: v.departmentIds } } });
  if (depts !== v.departmentIds.length) throw new AppError("Invalid department selection");
  const { departmentIds, ...data } = v;
  const drive = await db.placementDrive.create({ data: { ...data, collegeId: orgId, createdById: actor!.id, departments: { create: departmentIds.map((departmentId) => ({ departmentId })) } } });
  await activity({ orgId, actorId: actor!.id, entityType: "PlacementDrive", entityId: drive.id, action: "drive.created", summary: `Created placement drive "${drive.title}"` });
  return drive;
}

export async function updateDrive(actor: Actor | null, driveId: string, input: DriveInput) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const drive = await loadCollegeDrive(orgId, driveId);
  if (["COMPLETED", "CANCELLED"].includes(drive.status)) throw new AppError("This drive can no longer be edited");
  const v = driveSchema.parse(input);
  const depts = await db.department.count({ where: { orgId, id: { in: v.departmentIds } } });
  if (depts !== v.departmentIds.length) throw new AppError("Invalid department selection");
  const { departmentIds, ...data } = v;
  await db.$transaction(async (tx) => {
    await tx.placementDrive.update({ where: { id: driveId }, data });
    await tx.driveDepartment.deleteMany({ where: { driveId } });
    await tx.driveDepartment.createMany({ data: departmentIds.map((departmentId) => ({ driveId, departmentId })) });
  });
}

const DRIVE_FLOW: Record<DriveStatus, DriveStatus[]> = {
  DRAFT: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["ONGOING", "COMPLETED", "CANCELLED"],
  ONGOING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function setDriveStatus(actor: Actor | null, driveId: string, status: DriveStatus) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const drive = await loadCollegeDrive(orgId, driveId);
  if (!DRIVE_FLOW[drive.status].includes(status)) throw new AppError(`Cannot move a ${drive.status.toLowerCase()} drive to ${status.toLowerCase()}`);
  await db.placementDrive.update({ where: { id: driveId }, data: { status } });
  await activity({ orgId, actorId: actor!.id, entityType: "PlacementDrive", entityId: driveId, action: `drive.${status.toLowerCase()}`, summary: `Drive "${drive.title}" is now ${status.toLowerCase()}` });
  if (status === "PUBLISHED") {
    const eligible = await eligibleStudentsForDrive(drive);
    await notify({ userIds: eligible.map((s) => s.userId), type: "drive.published", ...(await noticeText("drive", { drive: drive.title, date: formatDate(drive.driveDate), deadline: drive.registrationDeadline ? `Register by ${formatDate(drive.registrationDeadline)}.` : "" })), link: `/student/drives/${drive.id}` });
    return { notified: eligible.length };
  }
  if (status === "CANCELLED") {
    const regs = await db.driveRegistration.findMany({ where: { driveId }, select: { student: { select: { userId: true } } } });
    await notify({ userIds: regs.map((r) => r.student.userId), type: "drive.cancelled", title: `Drive cancelled: ${drive.title}`, link: `/student/drives` });
  }
  return { notified: 0 };
}

export async function inviteCompanyToDrive(actor: Actor | null, driveId: string, companyId: string, message?: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const drive = await loadCollegeDrive(orgId, driveId);
  if (["COMPLETED", "CANCELLED"].includes(drive.status)) throw new AppError("Drive is closed");
  const company = await db.organization.findFirst({ where: { id: companyId, type: "COMPANY", status: "VERIFIED" } });
  if (!company) throw new AppError("Company not found or not verified");
  const dc = await db.driveCompany.upsert({ where: { driveId_companyId: { driveId, companyId } }, update: { status: "INVITED", message, respondedAt: null }, create: { driveId, companyId, message } });
  await activity({ orgId, actorId: actor!.id, entityType: "PlacementDrive", entityId: driveId, action: "drive.company_invited", summary: `Invited ${company.name} to "${drive.title}"` });
  await notify({ userIds: await orgMemberIds(companyId, RECRUITER_ROLES), type: "drive.invite", title: `Campus drive invitation from ${actor!.org!.name}`, body: `${drive.title} on ${formatDate(drive.driveDate)}.${message ? ` "${message}"` : ""}`, link: `/company/drives` });
  return dc;
}

export async function respondToDriveInvite(actor: Actor | null, driveCompanyId: string, accept: boolean) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const dc = await db.driveCompany.findFirst({ where: { id: driveCompanyId, companyId: orgId }, include: { drive: true } });
  if (!dc) throw new NotFoundError("Invitation");
  if (["COMPLETED", "CANCELLED"].includes(dc.drive.status)) throw new AppError("This drive is closed");
  await db.driveCompany.update({ where: { id: dc.id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() } });
  await activity({ orgId: dc.drive.collegeId, actorId: actor!.id, entityType: "PlacementDrive", entityId: dc.driveId, action: accept ? "drive.company_accepted" : "drive.company_declined", summary: `${actor!.org!.name} ${accept ? "accepted" : "declined"} "${dc.drive.title}"` });
  await notify({ userIds: await orgMemberIds(dc.drive.collegeId, PLACEMENT_ROLES), type: "drive.response", title: `${actor!.org!.name} ${accept ? "accepted" : "declined"} your drive invite`, body: dc.drive.title, link: `/college/drives/${dc.driveId}`, email: false });
}

export async function addScheduleItem(actor: Actor | null, driveId: string, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const drive = await loadCollegeDrive(orgId, driveId);
  const v = scheduleItemSchema.parse(input);
  const item = await db.driveScheduleItem.create({ data: { ...v, driveId } });
  if (drive.status !== "DRAFT") {
    const regs = await db.driveRegistration.findMany({ where: { driveId }, select: { student: { select: { userId: true } } } });
    await notify({ userIds: regs.map((r) => r.student.userId), type: "drive.schedule", title: `Schedule update: ${drive.title}`, body: `${v.title} – ${formatDate(v.startsAt, "dd MMM, h:mm a")}`, link: `/student/drives/${driveId}`, email: false });
  }
  return item;
}

export async function deleteScheduleItem(actor: Actor | null, itemId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const r = await db.driveScheduleItem.deleteMany({ where: { id: itemId, drive: { collegeId: orgId } } });
  if (!r.count) throw new NotFoundError("Schedule item");
}

// ───────── Student side ─────────

export async function registerForDrive(actor: Actor | null, driveId: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const drive = await db.placementDrive.findFirst({ where: { id: driveId, collegeId: student.collegeId ?? "-" }, include: { departments: true } });
  if (!drive) throw new NotFoundError("Drive");
  if (!["PUBLISHED", "ONGOING"].includes(drive.status)) throw new AppError("Registration is not open for this drive");
  if (deadlinePassed(drive.registrationDeadline)) throw new AppError("Registration deadline has passed");
  const e = checkDriveEligibility(drive, student, await policyFor(student));
  if (!e.eligible) throw new ForbiddenError(`Not eligible: ${e.reasons.join("; ")}`);
  const reg = await db.driveRegistration.upsert({ where: { driveId_studentId: { driveId, studentId } }, update: {}, create: { driveId, studentId } });
  await activity({ orgId: drive.collegeId, actorId: a.id, subjectUserId: a.id, entityType: "PlacementDrive", entityId: driveId, action: "drive.registered", summary: `${a.name} registered for "${drive.title}"` });
  return reg;
}

export async function unregisterFromDrive(actor: Actor | null, driveId: string) {
  const { studentId } = requireStudent(actor);
  const apps = await db.application.count({ where: { driveId, studentId, stage: { notIn: ["WITHDRAWN", "REJECTED"] } } });
  if (apps) throw new AppError("Withdraw your drive applications before unregistering");
  await db.driveRegistration.deleteMany({ where: { driveId, studentId } });
}

export async function listDrivesForStudent(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  if (!student.collegeId || student.collegeLinkStatus !== "VERIFIED") return { student, drives: [] };
  const drives = await db.placementDrive.findMany({
    where: { collegeId: student.collegeId, status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] } },
    include: { departments: { include: { department: true } }, companies: { where: { status: "ACCEPTED" }, include: { company: { select: { name: true } } } }, registrations: { where: { studentId } }, _count: { select: { registrations: true } } },
    orderBy: { driveDate: "desc" },
  });
  const policy = await policyFor(student);
  return { student, drives: drives.map((d) => ({ ...d, registered: d.registrations.length > 0, eligibility: checkDriveEligibility(d, student, policy) })) };
}

export async function getDriveForStudent(actor: Actor | null, driveId: string) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const drive = await db.placementDrive.findFirst({
    where: { id: driveId, collegeId: student.collegeId ?? "-", status: { not: "DRAFT" } },
    include: {
      college: { select: { name: true } },
      departments: { include: { department: true } },
      companies: { where: { status: "ACCEPTED" }, include: { company: { select: { name: true, industry: true, website: true } } } },
      schedule: { orderBy: { startsAt: "asc" } },
      registrations: { where: { studentId } },
      jobs: { where: { status: "PUBLISHED" }, include: { org: { select: { name: true } }, applications: { where: { studentId }, select: { id: true, stage: true } } } },
    },
  });
  if (!drive || student.collegeLinkStatus !== "VERIFIED") throw new NotFoundError("Drive");
  return { drive, registered: drive.registrations.length > 0, eligibility: checkDriveEligibility(drive, student, await policyFor(student)) };
}

// ───────── College & company views ─────────

export async function getDriveForCollege(actor: Actor | null, driveId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const drive = await db.placementDrive.findFirst({
    where: { id: driveId, collegeId: orgId },
    include: {
      departments: { include: { department: true } },
      companies: { include: { company: { select: { id: true, name: true, industry: true } } }, orderBy: { createdAt: "asc" } },
      schedule: { orderBy: { startsAt: "asc" } },
      registrations: { include: { student: { include: { user: { select: { name: true, email: true } }, department: { select: { code: true } } } } }, orderBy: { createdAt: "desc" } },
      jobs: { select: { id: true, title: true, status: true, org: { select: { name: true } }, _count: { select: { applications: true } } } },
      applications: { include: { job: { select: { title: true, org: { select: { name: true } } } }, student: { include: { user: { select: { name: true } } } }, offer: { select: { status: true, salary: true, currency: true } } }, orderBy: { stageChangedAt: "desc" } },
    },
  });
  if (!drive) throw new NotFoundError("Drive");
  const eligibleCount = (await eligibleStudentsForDrive(drive)).length;
  return { drive, eligibleCount };
}

export async function listDriveInvitesForCompany(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COMPANY");
  return db.driveCompany.findMany({
    where: { companyId: orgId },
    include: {
      drive: {
        include: {
          college: { select: { name: true, city: true } },
          departments: { include: { department: { select: { name: true, code: true } } } },
          schedule: { orderBy: { startsAt: "asc" } },
          _count: { select: { registrations: true } },
          jobs: { where: { orgId }, select: { id: true, title: true, status: true, _count: { select: { applications: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

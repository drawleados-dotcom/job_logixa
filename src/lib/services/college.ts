import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { AppError, ConflictError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify } from "../notify";
import { emailLayout, sendEmail } from "../email";
import { requireOrg, ORG_ADMIN_ROLES, PLACEMENT_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { issueToken, portfolioSlug } from "../auth/service";
import { academicYearSchema, collegeStudentSchema, collegeStudentUpdateSchema, courseSchema, departmentSchema, type CollegeStudentInput } from "../validation/college";

const STAFF = [...PLACEMENT_ROLES, "FACULTY" as const];

// ───────── Departments / courses / academic years ─────────

export async function upsertDepartment(actor: Actor | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES.concat("PLACEMENT_OFFICER") });
  const { id, ...v } = departmentSchema.parse(input);
  const clash = await db.department.findFirst({ where: { orgId, code: v.code, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new ConflictError(`Department code ${v.code} is already used`);
  if (id) {
    const r = await db.department.updateMany({ where: { id, orgId }, data: v });
    if (!r.count) throw new NotFoundError("Department");
    return id;
  }
  const d = await db.department.create({ data: { ...v, orgId } });
  await audit({ actorId: actor!.id, orgId, action: "department.created", entityType: "Department", entityId: d.id });
  return d.id;
}

export async function deleteDepartment(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES });
  const d = await db.department.findFirst({ where: { id, orgId }, include: { _count: { select: { students: true } } } });
  if (!d) throw new NotFoundError("Department");
  if (d._count.students) throw new AppError(`Move the ${d._count.students} student(s) out of this department first`);
  await db.department.delete({ where: { id } });
  await audit({ actorId: actor!.id, orgId, action: "department.deleted", entityType: "Department", entityId: id, meta: { name: d.name } });
}

export async function upsertCourse(actor: Actor | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES.concat("PLACEMENT_OFFICER") });
  const { id, ...v } = courseSchema.parse(input);
  const dept = await db.department.findFirst({ where: { id: v.departmentId, orgId } });
  if (!dept) throw new NotFoundError("Department");
  if (id) {
    const r = await db.course.updateMany({ where: { id, department: { orgId } }, data: v });
    if (!r.count) throw new NotFoundError("Course");
    return id;
  }
  return (await db.course.create({ data: v })).id;
}

export async function deleteCourse(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES });
  const r = await db.course.deleteMany({ where: { id, department: { orgId } } });
  if (!r.count) throw new NotFoundError("Course");
}

export async function addAcademicYear(actor: Actor | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES.concat("PLACEMENT_OFFICER") });
  const v = academicYearSchema.parse(input);
  return db.$transaction(async (tx) => {
    if (v.isCurrent) await tx.academicYear.updateMany({ where: { orgId }, data: { isCurrent: false } });
    return tx.academicYear.create({ data: { ...v, orgId } });
  });
}

export async function setCurrentAcademicYear(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES.concat("PLACEMENT_OFFICER") });
  await db.$transaction(async (tx) => {
    const y = await tx.academicYear.findFirst({ where: { id, orgId } });
    if (!y) throw new NotFoundError("Academic year");
    await tx.academicYear.updateMany({ where: { orgId }, data: { isCurrent: false } });
    await tx.academicYear.update({ where: { id }, data: { isCurrent: true } });
  });
}

export async function deleteAcademicYear(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES });
  const r = await db.academicYear.deleteMany({ where: { id, orgId } });
  if (!r.count) throw new NotFoundError("Academic year");
}

// ───────── Students ─────────

async function inviteStudentEmail(userId: string, email: string, collegeName: string) {
  const token = await issueToken(userId, "ACCOUNT_INVITE");
  const url = `${env.appUrl}/invite/${token}?kind=account`;
  await sendEmail({ to: email, subject: `${collegeName} invited you to Logixa`, html: emailLayout("Activate your student account", `${collegeName} has added you to Logixa for placements and internships. Set your password to get started.`, { label: "Activate account", url }) });
  return url;
}

/**
 * Adds one student to the college. New emails get a pre-created account (status INVITED);
 * existing student accounts are linked as PENDING and must accept from their profile
 * — a college can never silently take over an existing student's account.
 */
export async function addCollegeStudent(actor: Actor | null, input: CollegeStudentInput, opts: { audit?: boolean } = { audit: true }) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const v = collegeStudentSchema.parse(input);
  if (v.departmentId && !(await db.department.findFirst({ where: { id: v.departmentId, orgId } }))) throw new AppError("Invalid department");
  if (v.courseId && !(await db.course.findFirst({ where: { id: v.courseId, departmentId: v.departmentId ?? "-" } }))) throw new AppError("Invalid course");

  const existing = await db.user.findUnique({ where: { email: v.email }, include: { studentProfile: true } });
  if (existing) {
    if (existing.role !== "STUDENT" || !existing.studentProfile) throw new ConflictError(`${v.email} belongs to a non-student account`);
    if (existing.studentProfile.collegeId === orgId) throw new ConflictError(`${v.email} is already linked to your college`);
    if (existing.studentProfile.collegeLinkStatus === "VERIFIED") throw new ConflictError(`${v.email} is verified at another college`);
    await db.studentProfile.update({ where: { id: existing.studentProfile.id }, data: { collegeId: orgId, collegeLinkStatus: "PENDING" } });
    await notify({ userIds: [existing.id], type: "college.link_invite", title: `${actor!.org!.name} added you as a student`, body: "Confirm your college link from your profile (Academic tab).", link: "/student/profile?tab=academic" });
    return { status: "linked-existing" as const, userId: existing.id, inviteUrl: null };
  }

  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: v.email, name: v.name, role: "STUDENT", status: "INVITED", onboardedAt: new Date() } });
    await tx.studentProfile.create({
      data: {
        userId: u.id, portfolioSlug: await portfolioSlug(v.name, tx), collegeId: orgId, collegeLinkStatus: "VERIFIED",
        departmentId: v.departmentId, courseId: v.courseId, rollNumber: v.rollNumber, enrollmentYear: v.enrollmentYear,
        graduationYear: v.graduationYear, cgpa: v.cgpa, activeBacklogs: v.activeBacklogs ?? 0, phone: v.phone,
      },
    });
    return u;
  });
  const inviteUrl = v.sendInvite ? await inviteStudentEmail(user.id, user.email, actor!.org!.name) : null;
  if (opts.audit) await audit({ actorId: actor!.id, orgId, action: "college.student_added", entityType: "User", entityId: user.id });
  return { status: "created" as const, userId: user.id, inviteUrl };
}

export async function resendStudentInvite(actor: Actor | null, studentId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const s = await db.studentProfile.findFirst({ where: { id: studentId, collegeId: orgId }, include: { user: true } });
  if (!s) throw new NotFoundError("Student");
  if (s.user.status !== "INVITED") throw new AppError("This student has already activated their account");
  return inviteStudentEmail(s.userId, s.user.email, actor!.org!.name);
}

const HEADER_ALIASES: Record<string, keyof CollegeStudentInput | "department"> = {
  name: "name", "full name": "name", "student name": "name",
  email: "email", "email address": "email",
  department: "department", dept: "department", "department code": "department",
  roll: "rollNumber", "roll number": "rollNumber", "roll no": "rollNumber", rollnumber: "rollNumber",
  "enrollment year": "enrollmentYear", "graduation year": "graduationYear", batch: "graduationYear", graduationyear: "graduationYear",
  cgpa: "cgpa", gpa: "cgpa", backlogs: "activeBacklogs", "active backlogs": "activeBacklogs", phone: "phone", mobile: "phone",
};

export async function parseStudentFile(buffer: Buffer, filename: string): Promise<Record<string, string>[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) {
    const Papa = (await import("papaparse")).default;
    const res = Papa.parse<Record<string, string>>(buffer.toString("utf8").replace(/^﻿/, ""), { header: true, skipEmptyLines: true });
    return res.data;
  }
  if (lower.endsWith(".xlsx")) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const headers: string[] = [];
    ws.getRow(1).eachCell((c, i) => (headers[i] = String(c.text ?? "").trim()));
    const rows: Record<string, string>[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const r: Record<string, string> = {};
      row.eachCell((c, i) => { if (headers[i]) r[headers[i]!] = String(c.text ?? "").trim(); });
      if (Object.values(r).some(Boolean)) rows.push(r);
    });
    return rows;
  }
  throw new AppError("Upload a .csv or .xlsx file");
}

/** Bulk import. Each row is validated independently; a summary of failures is returned. */
export async function importStudents(actor: Actor | null, rows: Record<string, string>[], opts: { sendInvites: boolean }) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  if (!rows.length) throw new AppError("The file has no data rows");
  if (rows.length > 2000) throw new AppError("Import at most 2000 students per file");
  const depts = await db.department.findMany({ where: { orgId } });
  const deptBy = new Map<string, string>();
  for (const d of depts) { deptBy.set(d.code.toLowerCase(), d.id); deptBy.set(d.name.toLowerCase(), d.id); }

  const result = { created: 0, linked: 0, failed: [] as { row: number; email?: string; error: string }[] };
  for (const [i, raw] of rows.entries()) {
    const mapped: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(raw)) {
      const key = HEADER_ALIASES[k.trim().toLowerCase()];
      if (key) mapped[key] = typeof val === "string" ? val.trim() : val;
    }
    try {
      const deptRaw = String(mapped.department ?? "").toLowerCase();
      if (deptRaw && !deptBy.has(deptRaw)) throw new AppError(`Unknown department "${mapped.department}"`);
      const r = await addCollegeStudent(actor, { ...(mapped as CollegeStudentInput), departmentId: deptRaw ? deptBy.get(deptRaw) : undefined, sendInvite: opts.sendInvites }, { audit: false });
      if (r.status === "created") result.created++;
      else result.linked++;
    } catch (e) {
      const msg = e instanceof AppError ? e.message : e && typeof e === "object" && "issues" in e ? (e as { issues: { path: string[]; message: string }[] }).issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ") : "Invalid row";
      result.failed.push({ row: i + 2, email: String(mapped.email ?? ""), error: msg });
    }
  }
  await audit({ actorId: actor!.id, orgId, action: "college.students_imported", entityType: "Organization", entityId: orgId, meta: { created: result.created, linked: result.linked, failed: result.failed.length } });
  return result;
}

export async function reviewCollegeLink(actor: Actor | null, studentId: string, approve: boolean) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const s = await db.studentProfile.findFirst({ where: { id: studentId, collegeId: orgId, collegeLinkStatus: "PENDING" } });
  if (!s) throw new NotFoundError("Pending student");
  await db.studentProfile.update({ where: { id: s.id }, data: approve ? { collegeLinkStatus: "VERIFIED" } : { collegeLinkStatus: "REJECTED", collegeId: null, departmentId: null, courseId: null } });
  await audit({ actorId: actor!.id, orgId, action: approve ? "college.student_verified" : "college.student_rejected", entityType: "StudentProfile", entityId: s.id });
  await notify({ userIds: [s.userId], type: "college.link_review", title: approve ? `${actor!.org!.name} verified you` : `${actor!.org!.name} could not verify you`, body: approve ? "You can now access campus drives, internships and events." : "Check your academic details and try again.", link: "/student/profile?tab=academic" });
}

export async function updateCollegeStudent(actor: Actor | null, studentId: string, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const v = collegeStudentUpdateSchema.parse(input);
  const s = await db.studentProfile.findFirst({ where: { id: studentId, collegeId: orgId } });
  if (!s) throw new NotFoundError("Student");
  if (v.departmentId && !(await db.department.findFirst({ where: { id: v.departmentId, orgId } }))) throw new AppError("Invalid department");
  if (v.courseId && !(await db.course.findFirst({ where: { id: v.courseId, departmentId: v.departmentId ?? "-" } }))) throw new AppError("Invalid course");
  await db.studentProfile.update({ where: { id: s.id }, data: { ...v, departmentId: v.departmentId ?? null, courseId: v.courseId ?? null } });
  await audit({ actorId: actor!.id, orgId, action: "college.student_updated", entityType: "StudentProfile", entityId: s.id, meta: v as Prisma.InputJsonValue });
}

export async function removeCollegeStudent(actor: Actor | null, studentId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const s = await db.studentProfile.findFirst({ where: { id: studentId, collegeId: orgId } });
  if (!s) throw new NotFoundError("Student");
  await db.studentProfile.update({ where: { id: s.id }, data: { collegeId: null, collegeLinkStatus: "NONE", departmentId: null, courseId: null } });
  await audit({ actorId: actor!.id, orgId, action: "college.student_unlinked", entityType: "StudentProfile", entityId: s.id });
}

export type StudentFilter = { q?: string; department?: string; year?: string; skill?: string; placement?: string; link?: string; eligible?: string; minCgpa?: string; maxBacklogs?: string; academics?: string; page?: number };
export const STUDENTS_PAGE_SIZE = 25;

export function collegeStudentWhere(orgId: string, f: StudentFilter): Prisma.StudentProfileWhereInput {
  return {
    collegeId: orgId,
    ...(f.link ? { collegeLinkStatus: f.link as never } : { collegeLinkStatus: { in: ["VERIFIED", "PENDING"] } }),
    ...(f.department ? { departmentId: f.department } : {}),
    ...(f.year ? { graduationYear: Number(f.year) } : {}),
    ...(f.skill ? { skills: { has: f.skill } } : {}),
    ...(f.placement ? { placementStatus: f.placement as never } : {}),
    ...(f.eligible === "yes" ? { placementEligible: true } : f.eligible === "no" ? { placementEligible: false } : {}),
    ...(f.minCgpa && Number.isFinite(Number(f.minCgpa)) ? { cgpa: { gte: Number(f.minCgpa) } } : {}),
    ...(f.maxBacklogs && Number.isFinite(Number(f.maxBacklogs)) ? { activeBacklogs: { lte: Number(f.maxBacklogs) } } : {}),
    ...(f.academics === "verified" ? { academicVerifiedAt: { not: null } } : f.academics === "unverified" ? { academicVerifiedAt: null } : {}),
    ...(f.q ? { OR: [{ user: { name: { contains: f.q, mode: "insensitive" } } }, { user: { email: { contains: f.q, mode: "insensitive" } } }, { rollNumber: { contains: f.q, mode: "insensitive" } }] } : {}),
  };
}

export async function listCollegeStudents(actor: Actor | null, f: StudentFilter) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const where = collegeStudentWhere(orgId, f);
  const page = f.page ?? 1;
  const [items, total] = await Promise.all([
    db.studentProfile.findMany({
      where, skip: (page - 1) * STUDENTS_PAGE_SIZE, take: STUDENTS_PAGE_SIZE, orderBy: [{ collegeLinkStatus: "asc" }, { user: { name: "asc" } }],
      include: { user: { select: { name: true, email: true, status: true } }, department: { select: { name: true, code: true } }, _count: { select: { applications: true } } },
    }),
    db.studentProfile.count({ where }),
  ]);
  return { items, total, page };
}

/** Full record. Resumes/portfolio/applications are only visible if the student consented to share with their college. */
export async function getCollegeStudent(actor: Actor | null, studentId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const s = await db.studentProfile.findFirst({
    where: { id: studentId, collegeId: orgId },
    include: {
      user: { select: { name: true, email: true, status: true, avatarKey: true, createdAt: true, phone: true, phoneVerifiedAt: true } },
      department: true, course: true,
      documents: { orderBy: { createdAt: "desc" } },
      educations: true, certifications: true, experiences: true, achievements: true,
      projects: { where: { published: true } },
      resumes: { orderBy: { createdAt: "desc" } },
      applications: { include: { job: { select: { title: true, employmentType: true, org: { select: { name: true } } } }, offer: { select: { status: true, salary: true, currency: true } } }, orderBy: { appliedAt: "desc" } },
      internships: { orderBy: { createdAt: "desc" } },
      driveRegs: { include: { drive: { select: { title: true, driveDate: true } } } },
      eventRegs: { include: { event: { select: { title: true, startsAt: true } } } },
    },
  });
  if (!s) throw new NotFoundError("Student");
  const consent = s.shareWithCollege && s.collegeLinkStatus === "VERIFIED";
  return { student: consent ? s : { ...s, resumes: [], projects: [], applications: [], documents: [] }, consent };
}

export async function collegeOptions(orgId: string) {
  const [departments, courses] = await Promise.all([
    db.department.findMany({ where: { orgId }, orderBy: { name: "asc" } }),
    db.course.findMany({ where: { department: { orgId } }, orderBy: { name: "asc" } }),
  ]);
  return { departments, courses };
}


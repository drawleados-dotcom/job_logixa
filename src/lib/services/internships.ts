import type { InternshipStatus } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, PLACEMENT_ROLES, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { internshipManualSchema, internshipUpdateSchema } from "../validation/college";
import { jobEligibility } from "./jobs";
import { getSetting } from "./settings";
import { storage } from "../storage";
import { generateCertificatePdf } from "../pdf";
import { formatDate } from "../utils";
import { beforeDeadlineWhere } from "../job-status";

type Access = "student" | "company" | "college";

/** Loads an internship if the actor is the intern, the host company, or the intern's college. */
export async function loadInternship(actor: Actor | null, id: string) {
  if (!actor) throw new ForbiddenError();
  const i = await db.internshipPlacement.findUnique({
    where: { id },
    include: {
      student: { include: { user: { select: { id: true, name: true, email: true } }, department: { select: { name: true } } } },
      company: { select: { id: true, name: true } },
      college: { select: { id: true, name: true } },
      updates: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      application: { select: { id: true, job: { select: { title: true } } } },
    },
  });
  if (!i) throw new NotFoundError("Internship");
  let access: Access | null = null;
  if (actor.studentId && i.studentId === actor.studentId) access = "student";
  else if (actor.org?.type === "COMPANY" && i.companyId === actor.org.id) access = "company";
  else if (actor.org?.type === "COLLEGE" && i.collegeId === actor.org.id) access = "college";
  if (!access) throw new NotFoundError("Internship");
  return { internship: i, access };
}

// ───────── College: discover & share ─────────

export async function listInternshipOpportunities(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  return db.job.findMany({
    where: {
      employmentType: "INTERNSHIP", status: "PUBLISHED", moderationStatus: { not: "REMOVED" }, driveId: null, org: { status: "VERIFIED" },
      ...beforeDeadlineWhere(),
      AND: [{ OR: [{ collegeRestriction: "OPEN_TO_ALL" }, { allowedColleges: { some: { collegeId: orgId } } }, { shares: { some: { collegeId: orgId } } }] }],
    },
    include: { org: { select: { name: true } }, shares: { where: { collegeId: orgId } }, _count: { select: { applications: { where: { student: { collegeId: orgId } } } } } },
    orderBy: { publishedAt: "desc" },
  });
}

export async function shareInternship(actor: Actor | null, jobId: string, note?: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: [...PLACEMENT_ROLES, "FACULTY"] });
  const job = (await listInternshipOpportunities(actor)).find((j) => j.id === jobId);
  if (!job) throw new NotFoundError("Internship opportunity");
  await db.internshipShare.upsert({ where: { jobId_collegeId: { jobId, collegeId: orgId } }, update: { note }, create: { jobId, collegeId: orgId, note, sharedById: actor!.id } });
  const students = await db.studentProfile.findMany({ where: { collegeId: orgId, collegeLinkStatus: "VERIFIED", placementEligible: true }, include: { department: true } });
  const matching = await getSetting("aiMatching");
  const eligible = students.filter((s) => jobEligibility(job, s, matching).eligible);
  await notify({ userIds: eligible.map((s) => s.userId), type: "internship.shared", title: `Internship: ${job.title} at ${job.org.name}`, body: note || `${actor!.org!.name} recommends this internship.`, link: `/student/jobs/${job.id}` });
  await activity({ orgId, actorId: actor!.id, entityType: "Job", entityId: jobId, action: "internship.shared", summary: `Shared internship "${job.title}" with ${eligible.length} students` });
  return { notified: eligible.length };
}

export async function createManualInternship(actor: Actor | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: [...PLACEMENT_ROLES, "FACULTY"] });
  const v = internshipManualSchema.parse(input);
  const s = await db.studentProfile.findFirst({ where: { id: v.studentId, collegeId: orgId, collegeLinkStatus: "VERIFIED" } });
  if (!s) throw new AppError("Select a verified student of your college");
  const company = await db.organization.findFirst({ where: { type: "COMPANY", name: { equals: v.companyName, mode: "insensitive" } } });
  const i = await db.internshipPlacement.create({ data: { ...v, collegeId: orgId, companyId: company?.id, status: "APPROVED" } });
  await notify({ userIds: [s.userId], type: "internship.recorded", title: `Internship recorded: ${v.title}`, body: `${actor!.org!.name} added your internship at ${v.companyName}.`, link: "/student/internships#yours" });
  return i;
}

// ───────── Lifecycle ─────────

const FLOW: Record<InternshipStatus, InternshipStatus[]> = {
  PENDING_APPROVAL: ["APPROVED", "REJECTED"],
  APPROVED: ["ONGOING", "TERMINATED"],
  ONGOING: ["COMPLETED", "TERMINATED"],
  COMPLETED: [],
  TERMINATED: [],
  REJECTED: [],
};

export async function setInternshipStatus(actor: Actor | null, id: string, status: InternshipStatus) {
  const { internship: i, access } = await loadInternship(actor, id);
  if (access === "student") throw new ForbiddenError();
  if (access === "company") requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  if (access === "college") requireOrg(actor, "COLLEGE", { roles: [...PLACEMENT_ROLES, "FACULTY"] });
  if (["APPROVED", "REJECTED"].includes(status) && i.status === "PENDING_APPROVAL" && access !== "college") throw new ForbiddenError("Only the student's college can approve an internship");
  if (!FLOW[i.status].includes(status)) throw new AppError(`Cannot move from ${i.status.toLowerCase().replace("_", " ")} to ${status.toLowerCase().replace("_", " ")}`);
  if (status === "COMPLETED") return completeInternship(actor, id);
  await db.internshipPlacement.update({ where: { id }, data: { status, ...(status === "ONGOING" && !i.startDate ? { startDate: new Date() } : {}) } });
  await db.internshipUpdate.create({ data: { internshipId: id, authorId: actor!.id, kind: "NOTE", body: `Status changed to ${status.toLowerCase().replace("_", " ")}` } });
  await notifyParties(i, actor!, `Internship ${status.toLowerCase().replace("_", " ")}: ${i.title}`);
}

async function notifyParties(i: { id: string; companyId: string | null; collegeId: string | null; student: { user: { id: string } } }, actor: Actor, title: string, body?: string) {
  const ids = [i.student.user.id];
  if (i.companyId && actor.org?.id !== i.companyId) ids.push(...(await orgMemberIds(i.companyId, RECRUITER_ROLES)));
  if (i.collegeId && actor.org?.id !== i.collegeId) ids.push(...(await orgMemberIds(i.collegeId, PLACEMENT_ROLES)));
  await notify({ userIds: ids.filter((x) => x !== actor.id), type: "internship.update", title, body, link: "/student/internships#yours", email: false });
}

export async function addInternshipUpdate(actor: Actor | null, id: string, input: unknown) {
  const { internship: i, access } = await loadInternship(actor, id);
  const v = internshipUpdateSchema.parse(input);
  if (v.kind === "MENTOR_FEEDBACK" && access !== "company") throw new ForbiddenError("Only the host company can add mentor feedback");
  if (!["APPROVED", "ONGOING"].includes(i.status)) throw new AppError("Updates can only be added to active internships");
  await db.$transaction(async (tx) => {
    await tx.internshipUpdate.create({ data: { internshipId: id, authorId: actor!.id, kind: v.kind, body: v.body, progress: v.progress, rating: v.rating } });
    if (v.progress != null) await tx.internshipPlacement.update({ where: { id }, data: { progress: v.progress, ...(i.status === "APPROVED" ? { status: "ONGOING" } : {}) } });
  });
  await notifyParties(i, actor!, `Internship update: ${i.title}`, v.body.slice(0, 140));
}

/** Completes an internship. If no certificate was uploaded, Logixa generates one. */
export async function completeInternship(actor: Actor | null, id: string, uploadedKey?: string) {
  const { internship: i, access } = await loadInternship(actor, id);
  if (access === "student") throw new ForbiddenError();
  if (!["ONGOING", "APPROVED"].includes(i.status)) throw new AppError("Only active internships can be completed");
  let key = uploadedKey;
  if (!key) {
    const pdf = await generateCertificatePdf({
      title: "Certificate of Internship",
      recipient: i.student.user.name,
      body: `has successfully completed an internship as ${i.title} at ${i.companyName}${i.startDate ? ` from ${formatDate(i.startDate)}` : ""} to ${formatDate(i.endDate ?? new Date())}.`,
      issuer: i.company?.name ?? i.companyName,
      date: formatDate(new Date()),
      certificateId: i.id,
    });
    key = `certificates/internships/${i.id}.pdf`;
    await storage().put(key, pdf, "application/pdf");
  }
  await db.$transaction(async (tx) => {
    await tx.internshipPlacement.update({ where: { id }, data: { status: "COMPLETED", progress: 100, completedAt: new Date(), certificateKey: key } });
    await tx.internshipUpdate.create({ data: { internshipId: id, authorId: actor!.id, kind: "NOTE", body: "Internship completed; certificate issued" } });
    // Completed internships appear as experience on the student's profile/portfolio
    await tx.experience.create({ data: { studentId: i.studentId, company: i.companyName, title: `${i.title} (Intern)`, startDate: i.startDate, endDate: new Date(), description: "Internship completed via Talentsphere" } });
    await activity({ orgId: i.companyId ?? i.collegeId, actorId: actor!.id, subjectUserId: i.student.user.id, entityType: "InternshipPlacement", entityId: id, action: "internship.completed", summary: `${i.student.user.name} completed internship "${i.title}"` }, tx);
  });
  await notify({ userIds: [i.student.user.id], type: "internship.completed", title: `🎓 Internship completed: ${i.title}`, body: "Your completion certificate is available.", link: "/student/internships#yours" });
}

export async function setInternshipCertificate(actor: Actor | null, id: string, key: string) {
  const { internship: i, access } = await loadInternship(actor, id);
  if (access === "student") throw new ForbiddenError();
  if (i.status !== "COMPLETED") return completeInternship(actor, id, key);
  if (i.certificateKey) await storage().remove(i.certificateKey).catch(() => {});
  await db.internshipPlacement.update({ where: { id }, data: { certificateKey: key } });
}

export async function listInternships(actor: Actor | null, f: { status?: string } = {}) {
  if (!actor) throw new ForbiddenError();
  const where =
    actor.role === "STUDENT" ? { studentId: actor.studentId } :
    actor.org?.type === "COMPANY" ? { companyId: actor.org.id } :
    actor.org?.type === "COLLEGE" ? { collegeId: actor.org.id } : null;
  if (!where) throw new ForbiddenError();
  return db.internshipPlacement.findMany({
    where: { ...where, ...(f.status ? { status: f.status as InternshipStatus } : {}) },
    include: { student: { include: { user: { select: { name: true, email: true } }, department: { select: { code: true } } } }, college: { select: { name: true } }, company: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
  });
}

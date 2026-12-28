import { Prisma, type ApplicationStage } from "@prisma/client";
import { db, type Tx } from "../db";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { STUDENT_STAGE_LABEL, STUDENT_STEP_LABEL, toStudentStage } from "../constants";
import { getStageSettings } from "./pipeline";
import { checkMove, resolveTarget, stageName } from "../pipeline";
import { ATTACH_REQUIRED, fillPlaceholders, messageConfigFor, stageMessageFields } from "../stage-messages";
import { getStageTemplates } from "./stage-messages";
import { sendMessage } from "./inbox";
import { saveUpload, storage } from "../storage";
import { applySchema, type ApplyInput } from "../validation/student";
import { checkEligibility, jobEligibility, marketplaceWhere } from "./jobs";
import { checkDriveEligibility } from "./drives";
import { getSetting } from "./settings";
import { assertPolicyAllowsApplication, policyFor } from "./placement-policy";
import { humanize } from "../utils";
import { periodStart } from "../periods";
import { delayedCandidates } from "./recruitment-pace";
import { skillKey } from "./job-match";
import { EMPLOYER_PROJECTS } from "./student";

export const ATS_PAGE_SIZE = 25;

/** Stages that free the student to apply to the same job again. */
export const INACTIVE_STAGES: ApplicationStage[] = ["WITHDRAWN", "REJECTED"];
export const activeKey = (jobId: string, studentId: string) => `${jobId}:${studentId}`;
const closedKey = (applicationId: string) => `closed:${applicationId}`;

// ───────── Student: apply / withdraw ─────────

export async function applyToJob(actor: Actor | null, input: ApplyInput) {
  const { actor: a, studentId } = requireStudent(actor);
  const v = applySchema.parse(input);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true, user: true } });

  const job = await db.job.findFirst({
    where: { id: v.jobId, OR: [marketplaceWhere(student), { driveId: { not: null }, status: "PUBLISHED", moderationStatus: { not: "REMOVED" } }] },
    include: { questions: true, org: { select: { id: true, name: true, status: true } }, drive: { include: { departments: true } }, shares: { where: { collegeId: student.collegeId ?? "-" } } },
  });
  if (!job) throw new NotFoundError("Job");
  if (job.status !== "PUBLISHED") throw new AppError("This job is not accepting applications");
  if (job.deadline && job.deadline < new Date()) throw new AppError("The application deadline has passed");
  if (job.org.status !== "VERIFIED") throw new AppError("This employer is not currently accepting applications");

  // Campus-drive roles: only registered, eligible students of the drive's college
  if (job.drive) {
    const reg = await db.driveRegistration.findUnique({ where: { driveId_studentId: { driveId: job.drive.id, studentId } } });
    if (!reg) throw new ForbiddenError("Register for the placement drive before applying to its roles");
    const de = checkDriveEligibility(job.drive, student, await policyFor(student));
    if (!de.eligible) throw new AppError(`Not eligible: ${de.reasons.join("; ")}`);
  }
  const elig = job.drive ? checkEligibility(job, student) : jobEligibility(job, student, await getSetting("aiMatching"));
  if (!elig.eligible) throw new AppError(`Not eligible: ${elig.reasons.join("; ")}`);

  const resume = await db.resume.findFirst({ where: { id: v.resumeId, studentId } });
  if (!resume) throw new AppError("Select one of your resumes");

  // Documents the employer asked for (transcript, certificates, …) must be attached
  const docs = v.documentIds.length ? await db.studentDocument.findMany({ where: { id: { in: v.documentIds }, studentId } }) : [];
  if (docs.length !== v.documentIds.length) throw new AppError("Select documents from your profile");
  const missing = job.requiredDocuments.filter((k) => !docs.some((d) => d.kind === k));
  if (missing.length) throw new AppError(`Attach the required documents: ${missing.map((k) => humanize(k).toLowerCase()).join(", ")}`);

  await assertPolicyAllowsApplication(student, job);

  for (const q of job.questions) if (q.required && !v.answers[q.id]?.trim()) throw new AppError(`Please answer: "${q.question}"`);

  let app;
  try {
    app = await db.$transaction(async (tx) => {
      const created = await tx.application.create({
        data: {
          jobId: job.id,
          studentId,
          resumeId: resume.id,
          documentIds: docs.map((d) => d.id),
          coverLetter: v.coverLetter,
          source: job.drive ? "CAMPUS_DRIVE" : job.shares.length ? "COLLEGE_SHARE" : "DIRECT",
          driveId: job.drive?.id,
          activeKey: activeKey(job.id, studentId),
          answers: { create: job.questions.filter((q) => v.answers[q.id]?.trim()).map((q) => ({ questionId: q.id, answer: v.answers[q.id]!.trim() })) },
          history: { create: { toStage: "NEW", changedById: a.id, note: "Application submitted" } },
        },
      });
      await activity({ orgId: job.orgId, actorId: a.id, subjectUserId: a.id, entityType: "Application", entityId: created.id, action: "application.created", summary: `${a.name} applied for ${job.title}` }, tx);
      return created;
    });
  } catch (e) {
    // The unique index on activeKey ("<jobId>:<studentId>" while active) guards against races/double submits
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictError("You already have an active application for this job");
    throw e;
  }

  await Promise.all([
    notify({ userIds: await orgMemberIds(job.orgId, RECRUITER_ROLES), type: "application.new", title: `New application: ${job.title}`, body: `${a.name} applied${job.drive ? ` via ${job.drive.title}` : ""}.`, link: `/company/candidates/${app.id}` }),
    notify({ userIds: [a.id], type: "application.submitted", title: "Application submitted", body: `Your application for ${job.title} at ${job.org.name} was received.`, link: `/student/applications/${app.id}` }),
  ]);
  return app;
}

export async function withdrawApplication(actor: Actor | null, applicationId: string, reason?: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const app = await db.application.findFirst({ where: { id: applicationId, studentId }, include: { job: true } });
  if (!app) throw new NotFoundError("Application");
  if (["HIRED", "WITHDRAWN", "REJECTED"].includes(app.stage)) throw new AppError("This application can no longer be withdrawn");
  await db.$transaction(async (tx) => {
    await transition(tx, app.id, app.stage, "WITHDRAWN", a.id, reason?.slice(0, 500) || "Withdrawn by candidate");
    await tx.application.update({ where: { id: app.id }, data: { withdrawnAt: new Date() } });
    await tx.interview.updateMany({ where: { applicationId: app.id, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
    await tx.offer.updateMany({ where: { applicationId: app.id, status: { in: ["DRAFT", "SENT"] } }, data: { status: "WITHDRAWN" } });
    await activity({ orgId: app.job.orgId, actorId: a.id, subjectUserId: a.id, entityType: "Application", entityId: app.id, action: "application.withdrawn", summary: `${a.name} withdrew from ${app.job.title}` }, tx);
  });
  await notify({ userIds: await orgMemberIds(app.job.orgId, RECRUITER_ROLES), type: "application.withdrawn", title: `Candidate withdrew: ${app.job.title}`, body: `${a.name} withdrew their application.`, link: `/company/candidates/${app.id}`, email: false });
}

// ───────── Stage transitions ─────────

/**
 * Optimistic, transaction-safe stage change. Fails if someone else moved the candidate
 * in the meantime (the WHERE includes the expected current stage). Always writes history.
 */
export async function transition(
  tx: Tx, applicationId: string, from: ApplicationStage, to: ApplicationStage, actorId: string | null, note?: string,
  /** A stage the company added (it comes after `to`); any other move takes the candidate out of one. */
  custom?: { key: string; label: string } | null,
) {
  // Keep the "one active application per job" key in step with the stage
  let key: string | undefined;
  if (INACTIVE_STAGES.includes(to)) key = closedKey(applicationId);
  else if (INACTIVE_STAGES.includes(from)) {
    const a = await tx.application.findUniqueOrThrow({ where: { id: applicationId }, select: { jobId: true, studentId: true } });
    key = activeKey(a.jobId, a.studentId);
  }
  // Inbox: the change shows as a status update. One the company makes is new to the student;
  // the student's own (withdrawing, declining an offer) already notifies the recruiters.
  const owner = await tx.application.findUnique({ where: { id: applicationId }, select: { customStage: true, student: { select: { userId: true } }, job: { select: { org: { select: { customStages: true } } } } } });
  const fromCustomLabel = owner?.customStage ? owner.job.org.customStages.find((c) => c.key === owner.customStage)?.label ?? null : null;
  const byStudent = !!actorId && owner?.student.userId === actorId;
  let r;
  try {
    r = await tx.application.updateMany({
      where: { id: applicationId, stage: from },
      data: {
        stage: to, customStage: custom?.key ?? null, stageChangedAt: new Date(), lastMessageAt: new Date(), ...(byStudent ? {} : { studentUnread: true }),
        ...(to === "HIRED" ? { hiredAt: new Date() } : {}), ...(key ? { activeKey: key } : {}),
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ConflictError("The candidate already has another active application for this job");
    throw e;
  }
  if (r.count !== 1) throw new ConflictError("This application was updated by someone else. Refresh and try again.");
  await tx.applicationStageHistory.create({ data: { applicationId, fromStage: from, toStage: to, fromCustomLabel, toCustomLabel: custom?.label ?? null, changedById: actorId, note } });
}

/** Loads an application only if it belongs to the actor's company (tenant isolation). */
export async function loadCompanyApplication(orgId: string, applicationId: string) {
  const app = await db.application.findFirst({
    where: { id: applicationId, job: { orgId } },
    include: { job: true, student: { include: { user: true } }, offer: true },
  });
  if (!app) throw new NotFoundError("Application");
  return app;
}

export async function notifyStudentOfStage(app: { id: string; student: { userId: string }; job: { title: string } }, to: ApplicationStage, orgName: string, hasUpcomingInterview = false) {
  const label = STUDENT_STAGE_LABEL[toStudentStage(to, hasUpcomingInterview)];
  await notify({
    userIds: [app.student.userId],
    type: "application.stage",
    title: `${app.job.title}: ${label}`,
    body: to === "REJECTED" ? `${orgName} has decided not to move forward with your application.` : `Your application at ${orgName} is now "${label}".`,
    link: `/student/applications/${app.id}`,
  });
}

/**
 * The message sent with a stage change (Templates → Stage messages): written in the move dialog, or
 * the saved template as it is (bulk moves). Assessment and interview messages need a link or a document.
 */
export type StageMessageInput =
  | { fromTemplate: true }
  | { body: string; linkUrl?: string; linkLabel?: string; useTemplateDocument?: boolean; files?: File[] };

/** Moves a candidate to a stage (built-in, or "custom:<key>" for one the company added). */
export async function moveStage(actor: Actor | null, applicationId: string, to: string, note?: string, message?: StageMessageInput | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const app = await loadCompanyApplication(orgId, applicationId);
  const settings = await getStageSettings(orgId);
  const check = checkMove(settings, app, to);
  if (!check.ok) throw new AppError(check.reason!);
  const target = resolveTarget(settings, to)!;

  // Work out the message before moving, so a missing link or a bad file stops the move too.
  const cfg = message && !target.custom ? messageConfigFor(target.stage) : null;
  if (message && !cfg) throw new AppError("There's no message to send for this stage");
  let msg: { body: string; link: { url: string; label: string } | null; documents: { name: string; key: string; mimeType: string; size: number }[] } | null = null;
  const uploaded: Awaited<ReturnType<typeof saveUpload>>[] = [];
  if (message && cfg) {
    const tpl = (await getStageTemplates(orgId))[cfg.kind];
    const vars = { candidateName: app.student.user.name, jobTitle: app.job.title, companyName: actor!.org!.name };
    const input = "fromTemplate" in message
      ? { body: fillPlaceholders(tpl.body, vars), linkUrl: tpl.linkUrl ?? "", linkLabel: tpl.linkLabel ?? "", useTemplateDocument: true, files: [] as File[] }
      : message;
    const v = stageMessageFields.parse({ body: input.body, linkUrl: input.linkUrl, linkLabel: input.linkLabel });
    const link = cfg.attach && v.linkUrl ? { url: v.linkUrl, label: v.linkLabel || cfg.linkLabel } : null;
    const documents = cfg.attach && input.useTemplateDocument && tpl.document ? [tpl.document] : [];
    const files = cfg.attach ? (input.files ?? []).filter((f) => f && typeof f !== "string" && f.size > 0) : [];
    if (cfg.attach && !link && !documents.length && !files.length) {
      throw new AppError("fromTemplate" in message ? `Add a link or a document to the ${cfg.title} message in Templates first` : ATTACH_REQUIRED);
    }
    try {
      for (const f of files) uploaded.push(await saveUpload(f, "document", `messages/${app.id}`));
    } catch (e) {
      await Promise.all(uploaded.map((f) => storage().remove(f.key).catch(() => undefined)));
      throw e;
    }
    msg = { body: v.body, link, documents: [...documents, ...uploaded.map((f) => ({ name: f.name.slice(0, 120), key: f.key, mimeType: f.contentType, size: f.size }))] };
  }

  const fromName = stageName(settings, app);
  try {
    await db.$transaction(async (tx) => {
      await transition(tx, app.id, app.stage, target.stage, actor!.id, note?.slice(0, 1000), target.custom ? { key: target.custom.key, label: target.custom.label } : null);
      if (target.stage === "REJECTED") await tx.interview.updateMany({ where: { applicationId: app.id, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
      if (target.stage === "HIRED") await onHired(tx, app, actor!.id);
      await activity({ orgId, actorId: actor!.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "application.stage_changed", summary: `Moved ${app.student.user.name} from ${fromName} to ${target.label}`, meta: { from: app.stage, to: target.id } }, tx);
    });
  } catch (e) {
    await Promise.all(uploaded.map((f) => storage().remove(f.key).catch(() => undefined)));
    throw e;
  }
  if (msg) {
    const label = STUDENT_STAGE_LABEL[toStudentStage(target.stage, false)];
    await sendMessage(actor, app.id, msg.body, [], { link: msg.link, documents: msg.documents, title: `${app.job.title}: ${label}` });
  } else if (target.stage !== app.stage) {
    // A move into a company stage that follows the current one changes nothing for the candidate.
    await notifyStudentOfStage(app, target.stage, actor!.org!.name);
  }
}

/** Hiring side-effects: placement record for full-time roles, internship record for internships. */
async function onHired(tx: Tx, app: Awaited<ReturnType<typeof loadCompanyApplication>>, actorId: string) {
  if (app.job.employmentType === "INTERNSHIP") {
    const collegeId = app.student.collegeLinkStatus === "VERIFIED" ? app.student.collegeId : null;
    const existing = await tx.internshipPlacement.findFirst({ where: { applicationId: app.id } });
    if (!existing) await tx.internshipPlacement.create({
      data: {
        studentId: app.studentId,
        applicationId: app.id,
        companyId: app.job.orgId,
        companyName: (await tx.organization.findUniqueOrThrow({ where: { id: app.job.orgId } })).name,
        collegeId,
        title: app.job.title,
        startDate: app.offer?.joiningDate,
        endDate: app.offer?.joiningDate && app.job.durationMonths ? new Date(app.offer.joiningDate.getTime() + app.job.durationMonths * 30 * 86400_000) : null,
        status: collegeId ? "PENDING_APPROVAL" : "APPROVED",
      },
    });
  } else {
    await tx.studentProfile.update({ where: { id: app.studentId }, data: { placementStatus: "PLACED" } });
  }
  await tx.activity.create({ data: { orgId: app.job.orgId, actorId, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "application.hired", summary: `Hired ${app.student.user.name} for ${app.job.title}` } });
}

/** Moves up to 100 candidates; with `sendTemplate`, each gets the stage's saved message. */
export async function bulkMoveStage(actor: Actor | null, ids: string[], to: string, opts: { sendTemplate?: boolean } = {}) {
  const results = { moved: 0, failed: [] as string[] };
  for (const id of ids.slice(0, 100)) {
    try { await moveStage(actor, id, to, undefined, opts.sendTemplate ? { fromTemplate: true } : null); results.moved++; } catch (e) { results.failed.push(`${id}: ${e instanceof Error ? e.message : "error"}`); }
  }
  return results;
}

// ───────── Recruiter tools ─────────

export async function assignApplication(actor: Actor | null, applicationId: string, userId: string | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const app = await loadCompanyApplication(orgId, applicationId);
  if (userId) {
    const m = await db.orgMember.findFirst({ where: { orgId, userId }, include: { user: true } });
    if (!m) throw new AppError("Assignee must be a member of your team");
  }
  await db.application.update({ where: { id: app.id }, data: { assignedToId: userId } });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: app.id, action: "application.assigned", summary: userId ? `Assigned ${app.student.user.name} to a recruiter` : `Unassigned ${app.student.user.name}` });
  if (userId && userId !== actor!.id) await notify({ userIds: [userId], type: "application.assigned", title: "Candidate assigned to you", body: `${app.student.user.name} – ${app.job.title}`, link: `/company/candidates/${app.id}`, email: false });
}

export async function rateApplication(actor: Actor | null, applicationId: string, rating: number | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: [...RECRUITER_ROLES, "INTERVIEWER"] });
  if (rating != null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) throw new AppError("Rating must be 1–5");
  const app = await loadCompanyApplication(orgId, applicationId);
  await db.application.update({ where: { id: app.id }, data: { rating } });
}

export async function setApplicationTags(actor: Actor | null, applicationId: string, tags: string[]) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const app = await loadCompanyApplication(orgId, applicationId);
  const clean = [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 15).map((t) => t.slice(0, 30));
  await db.application.update({ where: { id: app.id }, data: { tags: clean } });
}

export async function addCandidateNote(actor: Actor | null, applicationId: string, body: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: [...RECRUITER_ROLES, "INTERVIEWER"] });
  const text = body.trim();
  if (text.length < 1 || text.length > 5000) throw new AppError("Note must be 1–5000 characters");
  const app = await loadCompanyApplication(orgId, applicationId);
  const note = await db.candidateNote.create({ data: { applicationId: app.id, authorId: actor!.id, body: text } });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: app.id, action: "note.added", summary: `${actor!.name} added a note` });
  return note;
}

export async function deleteCandidateNote(actor: Actor | null, noteId: string) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const note = await db.candidateNote.findFirst({ where: { id: noteId, application: { job: { orgId } } } });
  if (!note) throw new NotFoundError("Note");
  if (note.authorId !== actor!.id && !["OWNER", "ADMIN"].includes(actor!.memberRole!)) throw new ForbiddenError("You can only delete your own notes");
  await db.candidateNote.delete({ where: { id: note.id } });
}

// ───────── Queries ─────────

export type PipelineFilter = { jobId?: string; q?: string; stage?: string; assigned?: string; tag?: string; driveId?: string; source?: string; minRating?: string; /** A dashboard period (lib/periods.ts): applied since it began. */ applied?: string; /** "1": only candidates past their stage's time limit. */ delayed?: string; /** Candidates who list this skill, however it is spelled. */ skill?: string; page?: number };

/**
 * The candidates a filter selects. A built-in stage lists only candidates in that stage itself, not in
 * the company stages after it. The search matches the candidate's name, email or a skill, or the job title.
 */
async function pipelineWhere(orgId: string, actorId: string, f: Omit<PipelineFilter, "page">): Promise<Prisma.ApplicationWhereInput> {
  const notCustom: Prisma.ApplicationWhereInput = { OR: [{ customStage: null }, { customStage: { isSet: false } }] };
  // Students are found first, collection by collection: Prisma on MongoDB fails on an OR that filters
  // both the student's user and the student's skills through the application.
  const q = f.q?.trim();
  let studentIds: string[] = [];
  if (q) {
    const users = await db.user.findMany({ where: { role: "STUDENT", OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }, select: { id: true } });
    const students = await db.studentProfile.findMany({ where: { OR: [{ userId: { in: users.map((u) => u.id) } }, { skills: { has: q } }] }, select: { id: true } });
    studentIds = students.map((x) => x.id);
  }
  const since = periodStart(f.applied);
  const skill = f.skill?.trim() ? skillKey(f.skill.trim()) : null;
  const skilled = skill
    ? (await db.application.findMany({ where: { job: { orgId } }, select: { studentId: true, student: { select: { skills: true } } } })).filter((a) => a.student.skills.some((s) => skillKey(s) === skill)).map((a) => a.studentId)
    : null;
  return {
    ...(skilled ? { studentId: { in: [...new Set(skilled)] } } : {}),
    job: { orgId, ...(f.jobId ? { id: f.jobId } : {}) },
    ...(f.stage ? (f.stage.startsWith("custom:") ? { customStage: f.stage.slice(7) } : { stage: f.stage as ApplicationStage, AND: [notCustom] }) : {}),
    ...(f.assigned === "me" ? { assignedToId: actorId } : f.assigned === "none" ? { assignedToId: null } : f.assigned ? { assignedToId: f.assigned } : {}),
    ...(f.tag ? { tags: { has: f.tag.toLowerCase() } } : {}),
    ...(f.driveId ? { driveId: f.driveId } : {}),
    ...(f.source ? { source: f.source as never } : {}),
    ...(f.minRating ? { rating: { gte: Number(f.minRating) } } : {}),
    ...(since ? { appliedAt: { gte: since } } : {}),
    ...(f.delayed ? { id: { in: (await delayedCandidates(orgId)).map((d) => d.id) } } : {}),
    ...(q ? { OR: [{ studentId: { in: studentIds } }, { job: { title: { contains: q, mode: "insensitive" } } }] } : {}),
  };
}

/**
 * How many candidates each stage tab holds under the other filters, keyed like the stage filter
 * (a built-in stage, or "custom:<key>"), with "all" for the total.
 */
export async function pipelineStageCounts(actor: Actor | null, f: PipelineFilter) {
  const { orgId } = requireOrg(actor, "COMPANY");
  // groupBy can't take relation filters (job, student) on MongoDB, so this reads the two fields and counts here.
  const rows = await db.application.findMany({ where: await pipelineWhere(orgId, actor!.id, { ...f, stage: undefined }), select: { stage: true, customStage: true } });
  const counts: Record<string, number> = { all: rows.length };
  for (const r of rows) {
    const key = r.customStage ? `custom:${r.customStage}` : r.stage;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export async function listPipeline(actor: Actor | null, f: PipelineFilter, opts: { all?: boolean; /** Only these stages, with the company's own stages after them (the board). */ stages?: ApplicationStage[] } = {}) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const where: Prisma.ApplicationWhereInput = { ...(await pipelineWhere(orgId, actor!.id, f)), ...(opts.stages ? { stage: { in: opts.stages } } : {}) };
  const page = f.page ?? 1;
  const [items, total] = await Promise.all([
    db.application.findMany({
      where,
      orderBy: { stageChangedAt: "desc" },
      skip: opts.all ? 0 : (page - 1) * ATS_PAGE_SIZE,
      take: opts.all ? 500 : ATS_PAGE_SIZE,
      include: {
        job: { select: { id: true, title: true } },
        student: { select: { id: true, skills: true, cgpa: true, graduationYear: true, degree: true, branch: true, phone: true, city: true, state: true, collegeName: true, user: { select: { name: true, email: true, avatarKey: true, phone: true } }, college: { select: { name: true } } } },
        assignedTo: { select: { id: true, name: true } },
        interviews: { where: { status: "SCHEDULED", scheduledAt: { gte: new Date() } }, select: { scheduledAt: true, round: true }, orderBy: { scheduledAt: "asc" }, take: 1 },
      },
    }),
    db.application.count({ where }),
  ]);
  return { items: items.map((a) => ({ ...a, student: { ...a.student, phone: contactPhone(a.student) } })), total, page };
}

/**
 * The student's mobile for recruiters: the number on the account (the one Settings verifies and
 * changes), else the copy the profile took at onboarding.
 */
function contactPhone(s: { phone: string | null; user: { phone: string | null } }) {
  return s.user.phone ?? s.phone;
}

export async function getCandidate(actor: Actor | null, applicationId: string) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const app = await db.application.findFirst({
    where: { id: applicationId, job: { orgId } },
    include: {
      job: { include: { questions: true } },
      resume: true,
      answers: { include: { question: true } },
      assignedTo: { select: { id: true, name: true } },
      notes: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      history: { include: { changedBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
      interviews: { include: { panel: { include: { user: { select: { id: true, name: true } } } }, feedback: { include: { author: { select: { name: true } } } }, events: { orderBy: { createdAt: "asc" } } }, orderBy: { scheduledAt: "desc" } },
      offer: { include: { events: { orderBy: { createdAt: "asc" } } } },
      drive: { select: { title: true } },
      student: {
        include: {
          user: { select: { name: true, email: true, avatarKey: true, phone: true } },
          college: { select: { name: true } },
          department: { select: { name: true, code: true } },
          course: { select: { name: true } },
          educations: { orderBy: { endYear: "desc" } },
          experiences: { orderBy: { startDate: "desc" } },
          projects: { where: EMPLOYER_PROJECTS },
          certifications: true,
          achievements: true,
        },
      },
    },
  });
  if (!app) throw new NotFoundError("Candidate");
  app.student.phone = contactPhone(app.student);
  const [timeline, communications, otherApps, documents, templates] = await Promise.all([
    db.activity.findMany({ where: { entityType: "Application", entityId: app.id }, orderBy: { createdAt: "desc" }, take: 50, include: { actor: { select: { name: true } } } }),
    db.notification.findMany({ where: { userId: app.student.userId, link: { contains: app.id } }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.application.findMany({ where: { studentId: app.studentId, job: { orgId }, id: { not: app.id } }, include: { job: { select: { title: true } } } }),
    app.documentIds.length ? db.studentDocument.findMany({ where: { id: { in: app.documentIds }, studentId: app.studentId } }) : [],
    db.offerTemplate.findMany({ where: { orgId, approved: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const eligibility = checkEligibility(app.job, app.student);
  return { app, timeline, communications, otherApps, documents, templates, eligibility };
}

export async function listStudentApplications(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const now = new Date();
  const [apps, saved] = await Promise.all([
    db.application.findMany({
      where: { studentId },
      orderBy: { stageChangedAt: "desc" },
      include: {
        job: { select: { id: true, title: true, location: true, employmentType: true, org: { select: { name: true, logoKey: true } } } },
        interviews: { where: { status: "SCHEDULED", scheduledAt: { gte: now } }, select: { id: true, scheduledAt: true }, orderBy: { scheduledAt: "asc" } },
        offer: { select: { status: true } },
      },
    }),
    db.savedJob.findMany({ where: { studentId, job: { applications: { none: { studentId } } } }, include: { job: { select: { id: true, title: true, location: true, deadline: true, org: { select: { name: true, logoKey: true } } } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    apps: apps.map((a) => ({ ...a, studentStage: toStudentStage(a.stage, a.interviews.length > 0) })),
    saved,
  };
}

/** The student's application history as spreadsheet rows, newest application first. */
export async function studentApplicationRows(actor: Actor | null) {
  const { apps } = await listStudentApplications(actor);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  // Employers write these: a leading = + - @ would run as a formula in a spreadsheet.
  const text = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
  return apps.sort((a, b) => +b.appliedAt - +a.appliedAt).map((a) => ({
    Role: text(a.job.title), Employer: text(a.job.org.name), Type: a.job.employmentType === "INTERNSHIP" ? "Internship" : "Job", Location: text(a.job.location),
    Status: STUDENT_STAGE_LABEL[a.studentStage], Applied: day(a.appliedAt), "Last update": day(a.stageChangedAt),
  }));
}

export async function getStudentApplication(actor: Actor | null, applicationId: string) {
  const { studentId } = requireStudent(actor);
  const app = await db.application.findFirst({
    where: { id: applicationId, studentId },
    include: {
      job: { include: { org: { select: { name: true, logoKey: true, website: true } } } },
      resume: { select: { id: true, name: true, fileKey: true, skills: true } },
      answers: { include: { question: true } },
      history: { orderBy: { createdAt: "asc" } },
      // The employer's latest messages; the whole conversation is in the inbox.
      messages: { where: { fromCompany: true }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, body: true, linkUrl: true, linkLabel: true, createdAt: true } },
      interviews: { orderBy: { scheduledAt: "desc" }, include: { feedback: { where: { sharedWithCandidate: true }, select: { id: true, score: true, strengths: true, weaknesses: true, comments: true, createdAt: true } } } },
      offer: true,
    },
  });
  if (!app) throw new NotFoundError("Application");
  const upcoming = app.interviews.some((i) => i.status === "SCHEDULED" && i.scheduledAt > new Date());
  // Students see student-friendly stages; internal notes on history are not exposed.
  return {
    app: { ...app, history: app.history.map((h) => ({ id: h.id, createdAt: h.createdAt, toStage: h.toStage, label: STUDENT_STEP_LABEL[toStudentStage(h.toStage, h.toStage !== "ASSESSMENT")] })) },
    studentStage: toStudentStage(app.stage, upcoming),
  };
}

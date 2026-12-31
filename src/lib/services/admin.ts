import type { BillingCycle, ModerationStatus, OrgStatus, SubscriptionPlan, SubscriptionStatus, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { subscriptionName } from "../plans";
import { boughtPlan, listPlans } from "./plans";
import { AppError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireAdmin, requireSuperAdmin } from "../auth/guards";
import { confirmPassword } from "../auth/confirm-password";
import type { Actor } from "../auth/actor";
import { storage } from "../storage";
import { coerceSetting, getSetting, SETTING_DEFAULTS, type SettingKey } from "./settings";
import { onboardingIds } from "./org-approval";
import { noticeText } from "./notices";
import { unknownPlaceholders } from "../notices";
import { emailLayout, sendEmail } from "../email";
import { issueToken } from "../auth/service";
import { env } from "../env";
import { ADMIN_ROLES } from "../permissions";
import { expiredJobsWhere } from "./admin-overview";

const ORG_FLOW: Record<OrgStatus, OrgStatus[]> = {
  PENDING: ["VERIFIED", "REJECTED"],
  VERIFIED: ["SUSPENDED"],
  SUSPENDED: ["VERIFIED"],
  REJECTED: ["VERIFIED"],
};

/** Returns "first" when this was the first of the two approvals the four-eyes rule asks for: the organization still waits. */
export async function setOrgStatus(actor: Actor | null, orgId: string, status: OrgStatus, reason?: string, ip?: string): Promise<"done" | "first"> {
  const admin = requireAdmin(actor);
  const org = await db.organization.findUnique({ where: { id: orgId } });
  if (!org) throw new NotFoundError("Organization");
  if (!ORG_FLOW[org.status].includes(status)) throw new AppError(`Cannot change ${org.status.toLowerCase()} → ${status.toLowerCase()}`);
  if (org.status === "PENDING" && (await onboardingIds([orgId])).size) throw new AppError(`${org.name} hasn't finished onboarding yet. It comes to you for approval once it has.`);
  if ((status === "SUSPENDED" || status === "REJECTED") && !reason?.trim()) throw new AppError("A reason is required");
  if (org.status === "PENDING" && status === "VERIFIED" && (await getSetting("fourEyesApproval"))) {
    if (org.firstApprovedById === admin.id) throw new AppError("You gave the first approval. Another admin has to give the second one.");
    if (!org.firstApprovedById) {
      // Two admins approving at the same moment: only one of them is the first.
      const r = await db.organization.updateMany({ where: { id: orgId, status: "PENDING", OR: [{ firstApprovedById: null }, { firstApprovedById: { isSet: false } }] }, data: { firstApprovedById: admin.id } });
      if (!r.count) throw new AppError("Another admin has just approved this. Reload the page.");
      await audit({ actorId: admin.id, orgId, action: "org.first_approval", entityType: "Organization", entityId: orgId, ip });
      return "first";
    }
  }
  await db.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: orgId }, data: { status, statusReason: reason ?? null, firstApprovedById: null, ...(status === "VERIFIED" && !org.verifiedAt ? { verifiedAt: new Date() } : {}) } });
    // Suspension: pause the company's live jobs so they disappear from the marketplace
    if (status === "SUSPENDED" && org.type === "COMPANY") await tx.job.updateMany({ where: { orgId, status: "PUBLISHED" }, data: { status: "PAUSED" } });
    await audit({ actorId: admin.id, orgId, action: `org.${status.toLowerCase()}`, entityType: "Organization", entityId: orgId, meta: { from: org.status, reason: reason ?? null }, ip }, tx);
  });
  const verb = { VERIFIED: org.status === "PENDING" ? "verified" : "reactivated", SUSPENDED: "suspended", REJECTED: "rejected", PENDING: "updated" }[status];
  const text = status === "VERIFIED" && org.status === "PENDING"
    ? await noticeText("verified", { organization: org.name })
    : { title: `${org.name} has been ${verb}`, body: status === "VERIFIED" ? "You now have full access to Talentsphere." : undefined };
  await notify({ userIds: await orgMemberIds(orgId), type: "org.status", title: text.title, body: reason ?? text.body, link: org.type === "COMPANY" ? "/company" : "/college" });
  return "done";
}

/** All employers: whether this employer's new jobs need an admin's approval before they go live. */
export async function setJobApproval(actor: Actor | null, orgId: string, required: boolean, ip?: string) {
  const admin = requireSuperAdmin(actor);
  const org = await db.organization.findFirst({ where: { id: orgId, type: "COMPANY" }, select: { jobApproval: true } });
  if (!org) throw new NotFoundError("Employer");
  await db.organization.update({ where: { id: orgId }, data: { jobApproval: required } });
  await audit({ actorId: admin.id, orgId, action: "org.job_approval_changed", entityType: "Organization", entityId: orgId, meta: { from: org.jobApproval ?? null, to: required }, ip });
}

/** Emails the user a link to set a new password and signs them out everywhere (a lost or shared account). */
export async function resetUserAccess(actor: Actor | null, userId: string, ip?: string) {
  const admin = requireAdmin(actor);
  if (env.authProvider !== "local") throw new AppError("Passwords are managed by Supabase Auth");
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) throw new NotFoundError("User");
  if (u.role === "SUPER_ADMIN" || u.role === "PLATFORM_ADMIN") throw new AppError("Admins reset their own password from the sign-in page");
  if (u.status === "SUSPENDED") throw new AppError("Reactivate the account first");
  const token = await issueToken(u.id, "PASSWORD_RESET");
  await db.session.deleteMany({ where: { userId } });
  await audit({ actorId: admin.id, action: "user.access_reset", entityType: "User", entityId: userId, ip });
  await sendEmail({ to: u.email, subject: "Set a new Logixa password", html: emailLayout("Set a new password", "Logixa support reset access to your account and signed you out everywhere. Choose a new password with the link below; it expires in 1 hour.", { label: "Set a new password", url: `${env.appUrl}/reset-password?token=${token}` }) });
}

/** Archives every expired listing (see expiredJobsWhere): they leave the employers' job lists, applications are kept. */
export async function archiveExpiredJobs(actor: Actor | null, ip?: string) {
  const admin = requireAdmin(actor);
  const now = new Date();
  const jobs = await db.job.findMany({ where: expiredJobsWhere(now), select: { id: true, orgId: true, title: true, status: true, closedAt: true } });
  for (const j of jobs) {
    await db.$transaction(async (tx) => {
      await tx.job.update({ where: { id: j.id }, data: { status: "ARCHIVED", archivedAt: now, closedAt: j.closedAt ?? now } });
      await audit({ actorId: admin.id, orgId: j.orgId, action: "job.archived", entityType: "Job", entityId: j.id, meta: { title: j.title, from: j.status, reason: "expired" }, ip }, tx);
    });
  }
  return jobs.length;
}

export async function setUserStatus(actor: Actor | null, userId: string, status: UserStatus, ip?: string) {
  const admin = requireAdmin(actor);
  if (userId === admin.id) throw new AppError("You cannot change your own status");
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) throw new NotFoundError("User");
  if (u.role === "SUPER_ADMIN") throw new AppError("Super Admin accounts are managed via the CLI");
  if (u.role === "PLATFORM_ADMIN" && admin.role !== "SUPER_ADMIN") throw new AppError("Only a Super Admin can suspend another admin");
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status } });
    if (status === "SUSPENDED") await tx.session.deleteMany({ where: { userId } });
    await audit({ actorId: admin.id, action: status === "SUSPENDED" ? "user.suspended" : "user.reactivated", entityType: "User", entityId: userId, meta: { from: u.status }, ip }, tx);
  });
}

/**
 * Permanently deletes a student account (Super Admin and Platform Admin). The schema cascades the
 * profile, resumes, documents, applications with their interviews and offers, drive and event
 * registrations, internships, tickets, notifications, sessions and sign-in methods. This also
 * removes the activity feed about the student, the emails and SMS sent to them, staff
 * notifications and logged emails that link to their records, and their uploaded files. The audit
 * log keeps who deleted whom. `password` is the admin's own.
 */
export async function deleteStudentAccount(actor: Actor | null, userId: string, password: string, ip?: string) {
  const admin = requireAdmin(actor);
  await confirmPassword(admin, password);
  const u = await loadStudent(userId);
  if (!u) throw new NotFoundError("Student");
  if (u.role !== "STUDENT") throw new AppError("Only student accounts can be deleted here");
  await purgeStudent(u, admin.id, ip);
}

function loadStudent(userId: string) {
  return db.user.findUnique({
    where: { id: userId },
    include: {
      studentProfile: {
        include: {
          college: { select: { name: true } },
          resumes: { select: { fileKey: true } },
          documents: { select: { fileKey: true } },
          projects: { select: { imageKey: true, files: true } },
          internships: { select: { certificateKey: true } },
          applications: { select: { id: true, offer: { select: { letterKey: true } } } },
        },
      },
    },
  });
}

async function purgeStudent(u: NonNullable<Awaited<ReturnType<typeof loadStudent>>>, adminId: string, ip?: string) {
  const p = u.studentProfile;
  const files = [
    u.avatarKey,
    ...(p?.resumes.map((r) => r.fileKey) ?? []),
    ...(p?.documents.map((d) => d.fileKey) ?? []),
    ...(p?.projects.flatMap((x) => [x.imageKey, ...x.files.map((f) => f.key)]) ?? []),
    ...(p?.internships.map((i) => i.certificateKey) ?? []),
    ...(p?.applications.map((a) => a.offer?.letterKey) ?? []),
  ].filter((k): k is string => !!k);
  const addresses = [...new Set([u.email, u.phone, p?.phone].filter((v): v is string => !!v))];
  // The student's records that staff activity, notifications and emails point to ("New application …").
  const linkedIds = [u.id, ...(p ? [p.id, ...p.applications.map((a) => a.id)] : [])];

  await db.$transaction(async (tx) => {
    await tx.activity.deleteMany({ where: { OR: [{ subjectUserId: u.id }, { entityId: { in: linkedIds } }] } });
    await tx.emailOutbox.deleteMany({ where: { OR: [{ to: { in: addresses } }, ...linkedIds.map((id) => ({ html: { contains: id } }))] } });
    await tx.notification.deleteMany({ where: { OR: linkedIds.map((id) => ({ link: { contains: id } })) } });
    await tx.user.delete({ where: { id: u.id } }); // cascades everything that belongs to the student
    await audit({
      actorId: adminId, action: "admin.student_deleted", entityType: "User", entityId: u.id, ip,
      meta: { name: u.name, email: u.email, college: p?.college?.name ?? null, applications: p?.applications.length ?? 0, offers: p?.applications.filter((a) => a.offer).length ?? 0, placementStatus: p?.placementStatus ?? null },
    }, tx);
  }, { timeout: 60_000 });

  // Files go once the records are gone; a file that fails to delete only leaves an unreachable blob.
  await removeFiles(files);
}

function removeFiles(keys: (string | null | undefined)[]) {
  return Promise.all(keys.filter((k): k is string => !!k).map((k) => storage().remove(k).catch((e) => console.error("[storage] remove failed", k, e))));
}

// ───────── Delete and bulk delete (Super Admin) ─────────

export type BulkDeleteResult = { deleted: number; skipped: { name: string; reason: string }[] };
const MAX_BULK_DELETE = 100;

/** The ids to delete, de-duplicated. */
function deleteIds(ids: string[]) {
  const unique = [...new Set(ids.filter((id) => typeof id === "string" && id))];
  if (!unique.length) throw new AppError("Select at least one row");
  if (unique.length > MAX_BULK_DELETE) throw new AppError(`Delete at most ${MAX_BULK_DELETE} at a time`);
  return unique;
}

const errorText = (e: unknown) => (e instanceof AppError ? e.message : "Could not delete");

/**
 * Permanently deletes user accounts, one at a time. Students go with everything that belongs to them
 * (as deleteStudentAccount). Staff accounts take their memberships, notes and interview feedback;
 * jobs, interviews and messages they created stay, without the author. Skipped: Super Admins, the
 * admin's own account, and the only owner of an organization (delete the organization instead).
 * `password` is the admin's own, as in the deletes below.
 */
export async function deleteUsers(actor: Actor | null, userIds: string[], password: string, ip?: string): Promise<BulkDeleteResult> {
  const admin = requireSuperAdmin(actor);
  await confirmPassword(admin, password);
  return purgeUsers(admin, deleteIds(userIds), ip);
}

async function purgeUsers(admin: Actor, ids: string[], ip?: string): Promise<BulkDeleteResult> {
  const result: BulkDeleteResult = { deleted: 0, skipped: [] };
  for (const id of ids) {
    const u = await db.user.findUnique({ where: { id }, include: { memberships: { include: { org: { select: { id: true, name: true } } } } } });
    if (!u) continue; // already gone
    try {
      if (u.id === admin.id) throw new AppError("You cannot delete your own account");
      if (u.role === "SUPER_ADMIN") throw new AppError("Super Admin accounts are managed via the CLI");
      for (const m of u.memberships.filter((x) => x.role === "OWNER")) {
        const owners = await db.orgMember.count({ where: { orgId: m.orgId, role: "OWNER", userId: { not: u.id } } });
        if (!owners) throw new AppError(`Only owner of ${m.org.name}: delete the organization or make someone else owner first`);
      }
      if (u.role === "STUDENT") {
        const s = await loadStudent(u.id);
        if (s) await purgeStudent(s, admin.id, ip);
      } else {
        await db.$transaction(async (tx) => {
          await tx.activity.deleteMany({ where: { subjectUserId: u.id } });
          await tx.user.delete({ where: { id: u.id } });
          await audit({
            actorId: admin.id, action: "admin.user_deleted", entityType: "User", entityId: u.id, ip,
            meta: { name: u.name, email: u.email, role: u.role, organizations: u.memberships.map((m) => `${m.org.name} (${m.role.toLowerCase()})`) },
          }, tx);
        }, { timeout: 60_000 });
        await removeFiles([u.avatarKey]);
      }
      result.deleted++;
    } catch (e) {
      result.skipped.push({ name: u.email, reason: errorText(e) });
    }
  }
  return result;
}

/** Recruiters & staff: deletes the accounts of these org members (see deleteUsers). */
export async function deleteOrgMembers(actor: Actor | null, memberIds: string[], password: string, ip?: string) {
  const admin = requireSuperAdmin(actor);
  await confirmPassword(admin, password);
  const ids = deleteIds(memberIds);
  const members = await db.orgMember.findMany({ where: { id: { in: ids } }, select: { userId: true } });
  if (!members.length) return { deleted: 0, skipped: [] } satisfies BulkDeleteResult;
  return purgeUsers(admin, deleteIds(members.map((m) => m.userId)), ip);
}

/**
 * Permanently deletes organizations, one at a time. The schema cascades the organization's jobs and
 * every application to them, drives, events, documents, departments, templates and subscription;
 * students linked to a college are kept and unlinked. Team members who belong to no other
 * organization are deleted too, since their account has nothing left to open. The audit log keeps
 * who deleted what.
 */
export async function deleteOrganizations(actor: Actor | null, orgIds: string[], password: string, ip?: string): Promise<BulkDeleteResult> {
  const admin = requireSuperAdmin(actor);
  await confirmPassword(admin, password);
  const ids = deleteIds(orgIds);
  const result: BulkDeleteResult = { deleted: 0, skipped: [] };
  for (const id of ids) {
    const org = await db.organization.findUnique({
      where: { id },
      include: {
        documents: { select: { fileKey: true } },
        members: { include: { user: { select: { id: true, role: true, avatarKey: true, _count: { select: { memberships: true } } } } } },
        jobs: { select: { applications: { select: { offer: { select: { letterKey: true } } } } } },
        _count: { select: { jobs: true, students: true } },
      },
    });
    if (!org) continue;
    try {
      // Members with no other organization go too; admins and the actor never do.
      const orphans = org.members
        .map((m) => m.user)
        .filter((u) => u._count.memberships === 1 && u.id !== admin.id && (u.role === "COMPANY" || u.role === "COLLEGE"));
      const applications = org.jobs.reduce((n, j) => n + j.applications.length, 0);
      await db.$transaction(async (tx) => {
        await tx.organization.delete({ where: { id: org.id } }); // cascades everything that belongs to it
        if (orphans.length) {
          await tx.activity.deleteMany({ where: { subjectUserId: { in: orphans.map((u) => u.id) } } });
          for (const u of orphans) await tx.user.delete({ where: { id: u.id } }); // one by one, so each cascades
        }
        await audit({
          actorId: admin.id, action: "admin.org_deleted", entityType: "Organization", entityId: org.id, ip,
          meta: { name: org.name, type: org.type, email: org.officialEmail, jobs: org._count.jobs, applications, students: org._count.students, accountsDeleted: orphans.length },
        }, tx);
      }, { timeout: 120_000 });
      await removeFiles([
        org.logoKey,
        ...org.documents.map((d) => d.fileKey),
        ...org.jobs.flatMap((j) => j.applications.map((a) => a.offer?.letterKey)),
        ...orphans.map((u) => u.avatarKey),
      ]);
      result.deleted++;
    } catch (e) {
      result.skipped.push({ name: org.name, reason: errorText(e) });
    }
  }
  return result;
}

export async function setMemberRoleAsAdmin(actor: Actor | null, memberId: string, role: string) {
  const admin = requireSuperAdmin(actor);
  const parsed = z.enum(["OWNER", "ADMIN", "HR_MANAGER", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]).parse(role);
  const m = await db.orgMember.findUnique({ where: { id: memberId } });
  if (!m) throw new NotFoundError("Member");
  await db.orgMember.update({ where: { id: memberId }, data: { role: parsed } });
  await audit({ actorId: admin.id, orgId: m.orgId, action: "admin.member_role_changed", entityType: "OrgMember", entityId: memberId, meta: { from: m.role, to: parsed } });
}

export async function moderateJob(actor: Actor | null, jobId: string, status: ModerationStatus, note?: string) {
  const admin = requireAdmin(actor);
  const job = await db.job.findUnique({ where: { id: jobId } });
  if (!job) throw new NotFoundError("Job");
  if (status !== "APPROVED" && !note?.trim()) throw new AppError("Add a moderation note");
  await db.$transaction(async (tx) => {
    await tx.job.update({ where: { id: jobId }, data: { moderationStatus: status, moderationNote: note ?? null, ...(status === "REMOVED" && job.status === "PUBLISHED" ? { status: "PAUSED" } : {}) } });
    await audit({ actorId: admin.id, orgId: job.orgId, action: `job.moderation_${status.toLowerCase()}`, entityType: "Job", entityId: jobId, meta: { note: note ?? null } }, tx);
  });
  if (status !== "APPROVED") await notify({ userIds: await orgMemberIds(job.orgId, ["OWNER", "ADMIN", "HR_MANAGER", "RECRUITER"]), type: "job.moderation", title: `Job ${status === "REMOVED" ? "removed" : "flagged"}: ${job.title}`, body: note, link: `/company/jobs/${jobId}` });
}

/** An organization's plan, set by hand: one from the list (`planId`), or one of the older fixed plans kept as it is (`plan`). */
export async function updateSubscription(actor: Actor | null, orgId: string, input: { planId?: string; cycle?: BillingCycle | null; plan?: SubscriptionPlan; status: SubscriptionStatus; seats: number; renewsAt?: Date | null; notes?: string }) {
  const admin = requireSuperAdmin(actor);
  const { planId, cycle, plan, ...v } = z.object({
    planId: z.string().max(60).optional(), cycle: z.enum(["MONTHLY", "YEARLY"]).nullish(),
    plan: z.enum(["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"]).optional(), status: z.enum(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"]),
    seats: z.coerce.number().int().min(1).max(10000), renewsAt: z.coerce.date().nullable().optional(), notes: z.string().max(1000).optional(),
  }).parse(input);
  const [org, before] = await Promise.all([db.organization.findUnique({ where: { id: orgId }, select: { type: true } }), db.subscription.findUnique({ where: { orgId } })]);
  if (!org) throw new NotFoundError("Organization");
  if (!planId && !plan) throw new AppError("Choose a plan");
  const { free, ...bought } = planId ? boughtPlan(await listPlans(), org.type, planId, cycle, before) : { free: plan === "FREE", planId: null, planName: null, price: null, cycle: null };
  const data = { ...v, ...bought, plan: free ? "FREE" as const : planId ? "CUSTOM" as const : plan! };
  await db.subscription.upsert({ where: { orgId }, update: data, create: { ...data, orgId } });
  const summary = (x: { plan: SubscriptionPlan; planName: string | null; seats: number; status: SubscriptionStatus }) => ({ plan: subscriptionName(x), seats: x.seats, status: x.status });
  await audit({ actorId: admin.id, orgId, action: "subscription.updated", entityType: "Subscription", entityId: orgId, meta: { before: before ? summary(before) : null, after: summary(data) } });
}

/** Changes a ticket's status, priority or owner. `ownerId` is the admin who handles it; null = nobody. */
export async function updateTicket(actor: Actor | null, ticketId: string, { status, priority, ownerId }: { status?: TicketStatus; priority?: TicketPriority; ownerId?: string | null }) {
  const admin = requireAdmin(actor);
  const t = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!t) throw new NotFoundError("Ticket");
  if (ownerId && !(await db.user.count({ where: { id: ownerId, role: { in: ADMIN_ROLES }, status: "ACTIVE" } }))) throw new AppError("Assign the ticket to an active admin");
  const input = { status, priority, ownerId };
  await db.supportTicket.update({ where: { id: ticketId }, data: input });
  await audit({ actorId: admin.id, action: "ticket.updated", entityType: "SupportTicket", entityId: ticketId, meta: input });
  if (status && status !== t.status) await notify({ userIds: [t.userId], type: "ticket.status", title: `Support ticket ${status.toLowerCase().replace("_", " ")}`, body: t.subject, email: status === "RESOLVED" });
  if (ownerId && ownerId !== t.ownerId && ownerId !== admin.id) await notify({ userIds: [ownerId], type: "ticket.assigned", title: "Support ticket assigned to you", body: t.subject, link: "/admin/tickets", email: false });
}

export async function updateSetting(actor: Actor | null, key: string, value: unknown) {
  const admin = requireSuperAdmin(actor);
  if (!(key in SETTING_DEFAULTS)) throw new AppError("Unknown setting");
  const coerced = coerceSetting(key as SettingKey, value);
  if (typeof coerced === "number" && (!Number.isFinite(coerced) || coerced < 1)) throw new AppError("Must be a positive number");
  if (key === "studentRegistrationMode" && !["OPEN", "PARTNER_COLLEGES"].includes(coerced as string)) throw new AppError("Invalid registration mode");
  if (key.startsWith("notice")) {
    if (!(coerced as string).trim()) throw new AppError("Write the notice's text");
    if ((coerced as string).length > 500) throw new AppError("Keep it under 500 characters");
    const unknown = unknownPlaceholders(key, coerced as string);
    if (unknown.length) throw new AppError(`Unknown placeholder: ${unknown.join(", ")}`);
  }
  if (Array.isArray(coerced) && coerced.length === 0) throw new AppError("Add at least one value");
  await db.systemSetting.upsert({ where: { key }, update: { value: coerced as never }, create: { key, value: coerced as never } });
  await audit({ actorId: admin.id, action: "settings.updated", entityType: "SystemSetting", entityId: key, meta: { value: coerced as never } });
}

/** Approves a job submitted for review (it goes live) or sends it back to draft with a note. */
export async function reviewJob(actor: Actor | null, jobId: string, approve: boolean, note?: string, ip?: string) {
  const admin = requireAdmin(actor);
  const job = await db.job.findUnique({ where: { id: jobId }, include: { org: { select: { name: true, status: true } } } });
  if (!job) throw new NotFoundError("Job");
  if (job.status !== "PENDING_APPROVAL") throw new AppError("This job is not awaiting approval");
  if (!approve && !note?.trim()) throw new AppError("Tell the employer what to change");
  if (approve && job.org.status !== "VERIFIED") throw new AppError("Verify the employer before approving its jobs");
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.job.update({
      where: { id: jobId },
      data: approve
        ? { status: "PUBLISHED", publishedAt: job.publishedAt ?? now, approvalNote: note?.trim() || null, moderationStatus: "APPROVED" }
        : { status: "DRAFT", approvalNote: note!.trim() },
    });
    await audit({ actorId: admin.id, orgId: job.orgId, action: approve ? "job.approved" : "job.returned", entityType: "Job", entityId: jobId, meta: { note: note ?? null }, ip }, tx);
  });
  await notify({
    userIds: await orgMemberIds(job.orgId, ["OWNER", "ADMIN", "HR_MANAGER", "RECRUITER"]),
    type: approve ? "job.approved" : "job.returned",
    title: approve ? `Job approved and live: ${job.title}` : `Changes requested: ${job.title}`,
    body: approve ? "Your job is now visible to candidates." : note,
    link: `/company/jobs/${jobId}`,
  });
  if (approve && !job.publishedAt) {
    const { announceDriveJob } = await import("./jobs");
    await announceDriveJob(jobId, job.org.name);
  }
}

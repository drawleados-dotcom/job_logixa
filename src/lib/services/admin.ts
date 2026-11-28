import type { ModerationStatus, OrgStatus, SubscriptionPlan, SubscriptionStatus, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { SETTING_DEFAULTS, type SettingKey } from "./settings";

const ORG_FLOW: Record<OrgStatus, OrgStatus[]> = {
  PENDING: ["VERIFIED", "REJECTED"],
  VERIFIED: ["SUSPENDED"],
  SUSPENDED: ["VERIFIED"],
  REJECTED: ["VERIFIED"],
};

export async function setOrgStatus(actor: Actor | null, orgId: string, status: OrgStatus, reason?: string, ip?: string) {
  const admin = requireAdmin(actor);
  const org = await db.organization.findUnique({ where: { id: orgId } });
  if (!org) throw new NotFoundError("Organization");
  if (!ORG_FLOW[org.status].includes(status)) throw new AppError(`Cannot change ${org.status.toLowerCase()} → ${status.toLowerCase()}`);
  if ((status === "SUSPENDED" || status === "REJECTED") && !reason?.trim()) throw new AppError("A reason is required");
  await db.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: orgId }, data: { status, statusReason: reason ?? null, ...(status === "VERIFIED" && !org.verifiedAt ? { verifiedAt: new Date() } : {}) } });
    // Suspension: pause the company's live jobs so they disappear from the marketplace
    if (status === "SUSPENDED" && org.type === "COMPANY") await tx.job.updateMany({ where: { orgId, status: "PUBLISHED" }, data: { status: "PAUSED" } });
    await audit({ actorId: admin.id, orgId, action: `org.${status.toLowerCase()}`, entityType: "Organization", entityId: orgId, meta: { from: org.status, reason: reason ?? null }, ip }, tx);
  });
  const verb = { VERIFIED: org.status === "PENDING" ? "verified" : "reactivated", SUSPENDED: "suspended", REJECTED: "rejected", PENDING: "updated" }[status];
  await notify({ userIds: await orgMemberIds(orgId), type: "org.status", title: `${org.name} has been ${verb}`, body: reason ?? (status === "VERIFIED" ? "You now have full access to JOB OS." : undefined), link: org.type === "COMPANY" ? "/company" : "/college" });
}

export async function setUserStatus(actor: Actor | null, userId: string, status: UserStatus, ip?: string) {
  const admin = requireAdmin(actor);
  if (userId === admin.id) throw new AppError("You cannot change your own status");
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) throw new NotFoundError("User");
  if (u.role === "SUPER_ADMIN") throw new AppError("Super Admin accounts are managed via the CLI");
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status } });
    if (status === "SUSPENDED") await tx.session.deleteMany({ where: { userId } });
    await audit({ actorId: admin.id, action: status === "SUSPENDED" ? "user.suspended" : "user.reactivated", entityType: "User", entityId: userId, meta: { from: u.status }, ip }, tx);
  });
}

export async function setMemberRoleAsAdmin(actor: Actor | null, memberId: string, role: string) {
  const admin = requireAdmin(actor);
  const parsed = z.enum(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]).parse(role);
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
  if (status !== "APPROVED") await notify({ userIds: await orgMemberIds(job.orgId, ["OWNER", "ADMIN", "RECRUITER"]), type: "job.moderation", title: `Job ${status === "REMOVED" ? "removed" : "flagged"}: ${job.title}`, body: note, link: `/company/jobs/${jobId}` });
}

export async function updateSubscription(actor: Actor | null, orgId: string, input: { plan: SubscriptionPlan; status: SubscriptionStatus; seats: number; renewsAt?: Date | null; notes?: string }) {
  const admin = requireAdmin(actor);
  const v = z.object({
    plan: z.enum(["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"]), status: z.enum(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"]),
    seats: z.coerce.number().int().min(1).max(10000), renewsAt: z.coerce.date().nullable().optional(), notes: z.string().max(1000).optional(),
  }).parse(input);
  const before = await db.subscription.findUnique({ where: { orgId } });
  await db.subscription.upsert({ where: { orgId }, update: v, create: { ...v, orgId } });
  await audit({ actorId: admin.id, orgId, action: "subscription.updated", entityType: "Subscription", entityId: orgId, meta: { before: before ? { plan: before.plan, seats: before.seats, status: before.status } : null, after: { plan: v.plan, seats: v.seats, status: v.status } } });
}

export async function updateTicket(actor: Actor | null, ticketId: string, input: { status?: TicketStatus; priority?: TicketPriority }) {
  const admin = requireAdmin(actor);
  const t = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!t) throw new NotFoundError("Ticket");
  await db.supportTicket.update({ where: { id: ticketId }, data: input });
  await audit({ actorId: admin.id, action: "ticket.updated", entityType: "SupportTicket", entityId: ticketId, meta: input });
  if (input.status && input.status !== t.status) await notify({ userIds: [t.userId], type: "ticket.status", title: `Support ticket ${input.status.toLowerCase().replace("_", " ")}`, body: t.subject, email: input.status === "RESOLVED" });
}

export async function updateSetting(actor: Actor | null, key: string, value: unknown) {
  const admin = requireAdmin(actor);
  if (!(key in SETTING_DEFAULTS)) throw new AppError("Unknown setting");
  const expected = typeof SETTING_DEFAULTS[key as SettingKey];
  const coerced = expected === "boolean" ? value === true || value === "true" : expected === "number" ? Number(value) : String(value ?? "");
  if (expected === "number" && (!Number.isFinite(coerced as number) || (coerced as number) < 1)) throw new AppError("Must be a positive number");
  await db.systemSetting.upsert({ where: { key }, update: { value: coerced as never }, create: { key, value: coerced as never } });
  await audit({ actorId: admin.id, action: "settings.updated", entityType: "SystemSetting", entityId: key, meta: { value: coerced as never } });
}

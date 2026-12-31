import type { Prisma } from "@prisma/client";
import { addDays, subDays, subHours } from "date-fns";
import { startOfDay, startOfWeek } from "../dates";
import { db } from "../db";
import { env } from "../env";
import { smsProvider } from "../sms";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { ACTIVE_STAGES } from "../constants";
import { ADMIN_ROLES } from "../permissions";
import { businessDue, LIMITED_STAGES, slaOf, stageSlaDays } from "../recruitment-sla";
import { plural } from "../utils";
import { subscriptionName, subscriptionRuns } from "../plans";
import { approvalLateWhere, awaitingApprovalWhere } from "./org-approval";
import { getSetting } from "./settings";
import { aiUsage } from "./ai";

/**
 * What the admin sections count and list. Each rule (a flagged student, an expired listing, a delayed
 * application) is written once here, so a tile and the list it opens always agree.
 */

// ───────── Students ─────────

/** Phone numbers used by more than one student account. */
export async function sharedPhones(): Promise<string[]> {
  const rows = await db.studentProfile.groupBy({ by: ["phone"], where: { phone: { not: null } }, having: { phone: { _count: { gt: 1 } } } });
  return rows.map((r) => r.phone).filter((p): p is string => !!p);
}
export const duplicateStudentsWhere = async (): Promise<Prisma.StudentProfileWhereInput> => ({ phone: { in: await sharedPhones() } });
/** Suspended, or sharing a mobile number with another account. */
export const flaggedStudentsWhere = async (): Promise<Prisma.StudentProfileWhereInput> => ({ OR: [{ user: { status: "SUSPENDED" } }, await duplicateStudentsWhere()] });

export async function studentOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const [registered, active, verified, flagged, awaiting, suspended, requests, duplicates, open] = await Promise.all([
    db.studentProfile.count(),
    db.studentProfile.count({ where: { user: { lastLoginAt: { gte: subDays(now, 30) } } } }),
    db.studentProfile.count({ where: { academicVerifiedAt: { not: null } } }),
    flaggedStudentsWhere().then((where) => db.studentProfile.count({ where })),
    db.studentProfile.count({ where: { collegeLinkStatus: "PENDING" } }),
    db.studentProfile.count({ where: { user: { status: "SUSPENDED" } } }),
    openTickets({ category: "DATA_REQUEST" }),
    duplicateStudentsWhere().then((where) => db.studentProfile.count({ where })),
    db.studentProfile.count({ where: { openToRecruiters: true } }),
  ]);
  return { registered, active, verified, flagged, awaiting, suspended, requests, duplicates, open };
}

// ───────── Organizations ─────────

/** A suspended company, or one with a flagged or removed job. */
export const flaggedCompaniesWhere: Prisma.OrganizationWhereInput = { type: "COMPANY", OR: [{ status: "SUSPENDED" }, { jobs: { some: { moderationStatus: { in: ["FLAGGED", "REMOVED"] } } } }] };

/** The company overview shows the first few to work on; the college overview lists every college, those to verify first. */
export async function orgOverview(actor: Actor | null, type: "COMPANY" | "COLLEGE") {
  requireAdmin(actor);
  const all = type === "COLLEGE";
  const select = { id: true, type: true, name: true, status: true, city: true, industry: true, _count: { select: { students: true, jobs: true } } } as const;
  const [by, pending, flagged, waiting, newest, staff] = await Promise.all([
    db.organization.groupBy({ by: ["status"], where: { type }, _count: true }),
    db.organization.count({ where: { type, ...awaitingApprovalWhere } }),
    type === "COMPANY" ? db.organization.count({ where: flaggedCompaniesWhere }) : 0,
    db.organization.findMany({ where: { type, ...awaitingApprovalWhere }, orderBy: { createdAt: "asc" }, take: all ? undefined : 2, select }),
    db.organization.findMany({ where: { type, ...(all ? {} : { status: { not: "PENDING" } }) }, orderBy: { createdAt: "desc" }, take: all ? undefined : 4, select }),
    db.orgMember.count({ where: { org: { type } } }),
  ]);
  const of = (s: string) => by.find((r) => r.status === s)?._count ?? 0;
  const waitingIds = new Set(waiting.map((o) => o.id));
  const rest = newest.filter((o) => !waitingIds.has(o.id));
  return {
    total: by.reduce((n, r) => n + r._count, 0), verified: of("VERIFIED"), pending, suspended: of("SUSPENDED"),
    flagged, staff, rows: all ? [...waiting, ...rest] : [...waiting, ...rest].slice(0, 4),
    /** Pending but not waiting for an admin: still filling in onboarding. */
    onboarding: new Set(rest.filter((o) => o.status === "PENDING").map((o) => o.id)),
  };
}

// ───────── Jobs and drives ─────────

/** Closed, or past its last date, with no candidate still in progress: nothing is left to do with it. */
export const expiredJobsWhere = (now = new Date()): Prisma.JobWhereInput => ({
  OR: [{ status: "CLOSED" }, { status: { in: ["PUBLISHED", "PAUSED"] }, deadline: { lt: startOfDay(now), not: null } }],
  applications: { none: { stage: { in: ACTIVE_STAGES } } },
});

/** Live jobs a company has posted more than once (same title and place). */
export async function duplicateJobIds(): Promise<string[]> {
  const jobs = await db.job.findMany({ where: { status: "PUBLISHED" }, select: { id: true, orgId: true, title: true, location: true } });
  const groups = new Map<string, string[]>();
  for (const j of jobs) {
    const key = [j.orgId, j.title, j.location].map((s) => s.trim().toLowerCase()).join("|");
    groups.set(key, [...(groups.get(key) ?? []), j.id]);
  }
  return [...groups.values()].filter((ids) => ids.length > 1).flat();
}
/** Flagged by a moderator, or a possible duplicate. */
export const jobQualityWhere = async (): Promise<Prisma.JobWhereInput> => ({ OR: [{ moderationStatus: "FLAGGED" }, { id: { in: await duplicateJobIds() } }] });

/** Monday to Sunday of this week. */
export const thisWeek = (now = new Date()) => {
  const from = startOfWeek(now);
  return { gte: from, lt: addDays(from, 7) };
};

type ConflictDrive = { id: string; collegeId: string; driveDate: Date; companies: { companyId: string }[] };
/** Drives on the same day as another one of the same college, or with the same company. */
export function driveConflicts(drives: ConflictDrive[]): Set<string> {
  const groups = new Map<string, string[]>();
  for (const d of drives) {
    const day = startOfDay(d.driveDate).getTime();
    for (const who of [d.collegeId, ...d.companies.map((c) => c.companyId)]) groups.set(`${day}:${who}`, [...(groups.get(`${day}:${who}`) ?? []), d.id]);
  }
  return new Set([...groups.values()].filter((ids) => ids.length > 1).flat());
}
export async function conflictingDriveIds(now = new Date()) {
  return driveConflicts(await db.placementDrive.findMany({
    where: { status: { in: ["PUBLISHED", "ONGOING"] }, driveDate: { gte: startOfDay(now) } },
    select: { id: true, collegeId: true, driveDate: true, companies: { where: { status: "ACCEPTED" }, select: { companyId: true } } },
  }));
}

export async function jobOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const live: Prisma.JobWhereInput = { status: "PUBLISHED", moderationStatus: { not: "REMOVED" } };
  const job = { select: { id: true, title: true, employmentType: true, org: { select: { name: true } }, _count: { select: { applications: true } } } } as const;
  const [jobs, internships, drives, pending, expired, quality, conflicts, approvalOn, oldestPending, newestJob, newestInternship, drive] = await Promise.all([
    db.job.count({ where: { ...live, employmentType: { not: "INTERNSHIP" } } }),
    db.job.count({ where: { ...live, employmentType: "INTERNSHIP" } }),
    db.placementDrive.count({ where: { status: { in: ["PUBLISHED", "ONGOING"] } } }),
    db.job.count({ where: { status: "PENDING_APPROVAL" } }),
    db.job.count({ where: expiredJobsWhere(now) }),
    jobQualityWhere().then((where) => db.job.count({ where })),
    conflictingDriveIds(now),
    getSetting("requireJobApproval"),
    db.job.findFirst({ where: { status: "PENDING_APPROVAL" }, orderBy: { submittedAt: "asc" }, ...job }),
    db.job.findFirst({ where: { ...live, employmentType: { not: "INTERNSHIP" } }, orderBy: { publishedAt: "desc" }, ...job }),
    db.job.findFirst({ where: { ...live, employmentType: "INTERNSHIP" }, orderBy: { publishedAt: "desc" }, ...job }),
    db.placementDrive.findFirst({ where: { status: { in: ["PUBLISHED", "ONGOING"] }, driveDate: { gte: startOfDay(now) } }, orderBy: { driveDate: "asc" }, select: { id: true, title: true, driveDate: true, college: { select: { name: true } } } }),
  ]);
  return { jobs, internships, drives, pending, expired, quality, conflicts: conflicts.size, approvalOn, oldestPending, newestJob, newestInternship, drive };
}

// ───────── Applications and offers ─────────

/** Active applications that have waited in their stage longer than the company's own limit. */
export async function delayedApplicationIds(now = new Date()): Promise<string[]> {
  const apps = await db.application.findMany({
    // Every limit is at least one business day, so anything that moved in the last day can't be late.
    where: { stage: { in: LIMITED_STAGES }, stageChangedAt: { lt: subDays(now, 1) } },
    select: { id: true, stage: true, stageChangedAt: true, job: { select: { orgId: true } } },
  });
  const orgs = await db.organization.findMany({ where: { id: { in: [...new Set(apps.map((a) => a.job.orgId))] } }, select: { id: true, recruitmentSla: true } });
  const sla = new Map(orgs.map((o) => [o.id, slaOf(o.recruitmentSla)]));
  return apps.filter((a) => {
    const days = stageSlaDays(a.stage, sla.get(a.job.orgId) ?? slaOf());
    return days !== null && businessDue(a.stageChangedAt, days) < now;
  }).map((a) => a.id);
}

/** The application's stage and its offer say different things: one side wasn't updated. */
export const mismatchWhere: Prisma.ApplicationWhereInput = {
  OR: [
    { stage: "OFFER_RELEASED", OR: [{ offer: { is: null } }, { offer: { is: { status: { in: ["DRAFT", "WITHDRAWN", "DECLINED"] } } } }] },
    { stage: { notIn: ["OFFER_RELEASED", "HIRED"] }, offer: { is: { status: "ACCEPTED" } } },
    { stage: "HIRED", offer: { is: { status: { in: ["DRAFT", "SENT", "WITHDRAWN", "DECLINED"] } } } },
  ],
};
export function mismatchReason(stage: string, offer: string | null | undefined) {
  if (stage === "OFFER_RELEASED") return offer ? `In the offer stage, but the offer is ${offer.toLowerCase()}` : "In the offer stage, but no offer is recorded";
  if (stage === "HIRED") return `Hired, but the offer is ${offer?.toLowerCase()}`;
  return "The offer was accepted, but the stage hasn't moved";
}
/** Offers that reached the candidate (drafts don't count). */
export const recordedOffersWhere: Prisma.OfferWhereInput = { status: { not: "DRAFT" } };

export async function applicationOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const [total, shortlisted, interviews, offers, active, delayed, mismatches, unverified, open] = await Promise.all([
    db.application.count(),
    db.application.count({ where: { stage: "SHORTLISTED" } }),
    db.interview.count({ where: { status: "SCHEDULED", scheduledAt: { gte: now } } }),
    db.offer.count({ where: recordedOffersWhere }),
    db.application.count({ where: { stage: { in: ACTIVE_STAGES } } }),
    delayedApplicationIds(now),
    db.application.count({ where: mismatchWhere }),
    db.application.count({ where: { stage: "HIRED", placementVerifiedAt: null } }),
    db.studentProfile.count({ where: { openToRecruiters: true } }),
  ]);
  return { total, shortlisted, interviews, offers, active, delayed: delayed.length, mismatches, unverified, open };
}

// ───────── Approvals ─────────

/** Decisions recorded in the audit log by an approval or a review. */
export const DECISION_ACTIONS = [
  "org.first_approval", "org.verified", "org.rejected", "org.suspended", "job.approved", "job.returned", "job.moderation_approved", "job.moderation_flagged", "job.moderation_removed",
  "institution.approved", "institution.replaced", "institution.rejected",
];
/** A review that has waited longer than this is high priority. */
export const REVIEW_DAYS = 2;

export async function approvalOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const cutoff = subDays(now, REVIEW_DAYS);
  const [colleges, companies, jobs, names, lateOrgs, lateJobs, resolvedToday, flagged, rejected, fourEyes] = await Promise.all([
    db.organization.count({ where: { type: "COLLEGE", ...awaitingApprovalWhere } }),
    db.organization.count({ where: { type: "COMPANY", ...awaitingApprovalWhere } }),
    db.job.count({ where: { status: "PENDING_APPROVAL" } }),
    db.institutionName.count({ where: { status: "PENDING" } }),
    db.organization.count({ where: approvalLateWhere(cutoff) }),
    db.job.count({ where: { status: "PENDING_APPROVAL", submittedAt: { lt: cutoff, not: null } } }),
    db.auditLog.count({ where: { action: { in: DECISION_ACTIONS }, createdAt: { gte: startOfDay(now) } } }),
    db.job.count({ where: { moderationStatus: "FLAGGED" } }),
    db.organization.count({ where: { status: "REJECTED" } }),
    getSetting("fourEyesApproval"),
  ]);
  return { pending: colleges + companies + jobs + names, colleges, companies, jobs, names, high: lateOrgs + lateJobs, resolvedToday, flagged, rejected, fourEyes };
}

// ───────── Support ─────────

const OPEN: Prisma.SupportTicketWhereInput = { status: { in: ["OPEN", "IN_PROGRESS"] } };
const openTickets = (where: Prisma.SupportTicketWhereInput) => db.supportTicket.count({ where: { ...OPEN, ...where } });

/** Open tickets nobody from support has answered within the time limit in System settings. */
export async function overdueTicketsWhere(now = new Date()): Promise<Prisma.SupportTicketWhereInput> {
  return { ...OPEN, createdAt: { lt: subHours(now, await getSetting("supportSlaHours")) }, messages: { none: { author: { role: { in: ADMIN_ROLES } } } } };
}

/** Open tickets that need attention first: urgent, or past the time limit for a first reply. */
export async function escalatedTicketsWhere(now = new Date()): Promise<Prisma.SupportTicketWhereInput> {
  return { ...OPEN, OR: [{ priority: "URGENT" }, await overdueTicketsWhere(now)] };
}

export async function supportOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const [byPriority, recovery, jobDisputes, corrections, interviews, resolvedToday, breaches, escalated, messages, students, companies, colleges, faqs, slaHours] = await Promise.all([
    db.supportTicket.groupBy({ by: ["priority"], where: OPEN, _count: true }),
    openTickets({ category: "ACCOUNT", user: { role: "STUDENT" } }), openTickets({ category: "JOB_DISPUTE", user: { role: "COMPANY" } }),
    openTickets({ category: "DATA_CORRECTION", user: { role: "COLLEGE" } }), openTickets({ category: "INTERVIEW" }),
    db.supportTicket.count({ where: { status: { in: ["RESOLVED", "CLOSED"] }, updatedAt: { gte: startOfDay(now) } } }),
    overdueTicketsWhere(now).then((where) => db.supportTicket.count({ where })),
    escalatedTicketsWhere(now).then((where) => db.supportTicket.count({ where })),
    db.contactMessage.count({ where: { status: "NEW" } }),
    openTickets({ user: { role: "STUDENT" } }), openTickets({ user: { role: "COMPANY" } }), openTickets({ user: { role: "COLLEGE" } }),
    db.contentItem.count({ where: { kind: "FAQ", published: true } }),
    getSetting("supportSlaHours"),
  ]);
  return {
    open: byPriority.reduce((n, r) => n + r._count, 0), urgent: byPriority.find((r) => r.priority === "URGENT")?._count ?? 0,
    recovery, jobDisputes, corrections, interviews, resolvedToday, breaches, escalated, messages, students, companies, colleges, faqs, slaHours,
  };
}

// ───────── Revenue ─────────
// Prisma's groupBy crashes on MongoDB when a record doesn't have the field at all, as records from before
// the field was added don't: group only by required fields, or leave those records out ({ not: null }).

/** A paid plan whose payment is late, or that renews within 30 days. */
export const renewalsDueWhere = (now = new Date()): Prisma.SubscriptionWhereInput => ({ plan: { not: "FREE" }, OR: [{ status: "PAST_DUE" }, { status: { not: "CANCELLED" }, renewsAt: { lte: addDays(now, 30), not: null } }] });

export async function billingOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const paid: Prisma.SubscriptionWhereInput = { plan: { not: "FREE" } };
  const [paying, active, renewals, pastDue, companyPlans, collegePlans, requests, byPlan, students] = await Promise.all([
    db.subscription.count({ where: { ...paid, status: "ACTIVE", org: { type: "COMPANY" } } }),
    db.subscription.count({ where: { ...paid, status: { in: ["ACTIVE", "TRIALING"] } } }),
    db.subscription.count({ where: renewalsDueWhere(now) }),
    db.subscription.count({ where: { ...paid, status: "PAST_DUE" } }),
    db.subscription.count({ where: { ...paid, org: { type: "COMPANY" } } }),
    db.subscription.count({ where: { ...paid, org: { type: "COLLEGE" } } }),
    openTickets({ category: "BILLING" }),
    db.subscription.findMany({ where: { status: { in: ["ACTIVE", "TRIALING"] } }, select: { plan: true, planName: true } }),
    db.studentSubscription.findMany({ where: { status: { not: "CANCELLED" } }, select: { planName: true, status: true, renewsAt: true } }),
  ]);
  const running = students.filter((s) => subscriptionRuns(s, now));
  const mix = new Map<string, number>();
  for (const name of [...byPlan.map(subscriptionName), ...running.map((s) => s.planName)]) mix.set(name, (mix.get(name) ?? 0) + 1);
  return { paying, active, renewals, pastDue, companyPlans, collegePlans, requests, byPlan: [...mix].map(([plan, count]) => ({ plan, count })) };
}

// ───────── Communications ─────────

export async function communicationsOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const today = { gte: startOfDay(now) };
  const [campaigns, notifications, failed, outbox, muted] = await Promise.all([
    db.announcement.count({ where: { orgId: null } }),
    db.notification.count({ where: { createdAt: today } }),
    db.emailOutbox.count({ where: { status: "FAILED", createdAt: { gte: subDays(now, 7) } } }),
    db.emailOutbox.count({ where: { createdAt: today } }),
    db.orgMember.count({ where: { mutedNotifications: { isEmpty: false } } }),
  ]);
  return { campaigns, notifications, failed, outbox, muted, email: !!env.smtpHost, sms: smsProvider() !== "log" };
}

// ───────── Content ─────────

export async function contentOverview(actor: Actor | null) {
  requireAdmin(actor);
  const [items, draft, versions, flagged] = await Promise.all([
    db.contentItem.findMany({ select: { kind: true, audience: true, published: true } }),
    db.landingVersion.count({ where: { status: "DRAFT" } }),
    db.landingVersion.count({ where: { status: "PUBLISHED" } }),
    db.job.count({ where: { moderationStatus: "FLAGGED" } }),
  ]);
  const count = (f: (r: (typeof items)[number]) => boolean) => items.filter(f).length;
  return {
    hidden: count((r) => !r.published), draft: draft > 0, versions, flagged,
    banners: count((r) => r.kind === "BANNER" && r.published),
    faqs: (audience: string) => count((r) => r.kind === "FAQ" && r.audience === audience),
  };
}

// ───────── AI, security, platform health ─────────

export async function aiOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const [today, week, decisions, toolsOn, delayed, matchingOn, readinessOn, bottlenecksOn] = await Promise.all([
    aiUsage(actor, startOfDay(now)),
    aiUsage(actor, subDays(now, 7)),
    db.applicationStageHistory.count({ where: { changedById: { not: null }, createdAt: { gte: subDays(now, 7) } } }),
    getSetting("aiResumeTools"),
    delayedApplicationIds(now),
    getSetting("aiMatching"),
    getSetting("aiReadiness"),
    getSetting("aiBottlenecks"),
  ]);
  return { today: today.calls, week: week.calls, failures: week.failures, decisions, configured: !!env.anthropicApiKey, toolsOn, delayed: delayed.length, matchingOn, readinessOn, bottlenecksOn };
}

export async function securityOverview(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const admins: Prisma.UserWhereInput = { role: { in: ADMIN_ROLES }, status: { not: "SUSPENDED" } };
  const [accounts, withMfa, failedCodes, events, requests, adminLogins, roleChanges, exports, mfaRequired] = await Promise.all([
    db.user.count({ where: admins }),
    db.user.count({ where: { ...admins, mfaEnabledAt: { not: null } } }),
    db.auditLog.count({ where: { action: "user.mfa_failed", createdAt: { gte: subDays(now, 1) } } }),
    db.auditLog.count({ where: { createdAt: { gte: startOfDay(now) } } }),
    openTickets({ category: "DATA_REQUEST" }),
    db.auditLog.count({ where: { action: "user.login", actor: { role: { in: ADMIN_ROLES } }, createdAt: { gte: subDays(now, 7) } } }),
    db.auditLog.count({ where: { action: { contains: "role_changed" }, createdAt: { gte: subDays(now, 30) } } }),
    db.auditLog.count({ where: { action: "report.exported", createdAt: { gte: subDays(now, 30) } } }),
    getSetting("requireMfaForAdmins"),
  ]);
  return { accounts, mfa: accounts ? Math.round((withMfa / accounts) * 100) : 0, failedCodes, events, requests, adminLogins, roleChanges, exports, mfaRequired };
}

export type PlatformNote = { title: string; note: string; href: string; action: string };

/** Things that need someone's attention now (alerts), and work that would tidy the platform up (suggestions). Simple rules over live data. */
export async function platformNotes(actor: Actor | null, now = new Date()) {
  const admin = requireAdmin(actor);
  const isSuper = admin.role === "SUPER_ADMIN";
  const day = subDays(now, 1);
  const [failed, overdue, failedCodes, ai, approvals, pastDue, expired, duplicateJobs, conflicts, duplicates, delayed, mismatches, withoutMfa, planRequests] = await Promise.all([
    db.emailOutbox.count({ where: { status: "FAILED", createdAt: { gte: day } } }),
    overdueTicketsWhere(now).then((where) => db.supportTicket.count({ where })),
    db.auditLog.count({ where: { action: "user.mfa_failed", createdAt: { gte: day } } }),
    aiUsage(actor, day),
    approvalOverview(actor, now),
    db.subscription.count({ where: { plan: { not: "FREE" }, status: "PAST_DUE" } }),
    db.job.count({ where: expiredJobsWhere(now) }),
    duplicateJobIds(),
    conflictingDriveIds(now),
    duplicateStudentsWhere().then((where) => db.studentProfile.count({ where })),
    delayedApplicationIds(now),
    db.application.count({ where: mismatchWhere }),
    db.user.count({ where: { role: { in: ADMIN_ROLES }, status: "ACTIVE", mfaEnabledAt: null } }),
    isSuper ? db.planRequest.count({ where: { status: "OPEN" } }) : 0,
  ]);
  const alerts: (PlatformNote | false)[] = [
    !env.smtpHost && { title: "Emails are not being delivered", note: "No mail server is set up, so emails are only logged", href: "/admin/emails", action: "View log" },
    failed > 0 && { title: "Emails or SMS that failed to send", note: `${failed} in the last 24 hours`, href: "/admin/emails?status=FAILED", action: "Investigate" },
    overdue > 0 && { title: "Support tickets waiting too long", note: `${plural(overdue, "ticket")} without a reply`, href: "/admin/tickets?overdue=1", action: "Reply" },
    failedCodes >= 5 && { title: "Wrong two-factor codes", note: `${failedCodes} in the last 24 hours`, href: "/admin/audit?action=user.mfa_failed", action: "Investigate" },
    ai.failures > 0 && { title: "AI requests that failed", note: `${ai.failures} of ${ai.calls} in the last 24 hours`, href: "/admin/ai/features", action: "Inspect" },
    approvals.high > 0 && { title: `Reviews waiting more than ${REVIEW_DAYS} days`, note: `${approvals.high} to decide`, href: "/admin/approvals", action: "Review" },
    isSuper && planRequests > 0 && { title: "Plan requests", note: `${plural(planRequests, "request")} waiting to be activated`, href: "/admin/plans/requests", action: "Review" },
    isSuper && pastDue > 0 && { title: "Plans past due", note: plural(pastDue, "organization"), href: "/admin/subscriptions?due=1", action: "Open" },
  ];
  const suggestions: (PlatformNote | false)[] = [
    expired > 0 && { title: "Archive expired listings", note: `${plural(expired, "job")} over, with no candidate in progress`, href: "/admin/jobs/all?view=expired", action: "Archive" },
    duplicateJobs.length > 0 && { title: "Jobs that look posted twice", note: `${duplicateJobs.length} live jobs`, href: "/admin/jobs/all?view=quality", action: "Moderate" },
    conflicts.size > 0 && { title: "Drives on the same day", note: `${conflicts.size} drives share a date with the same college or company`, href: "/admin/drives?view=conflicts", action: "View" },
    duplicates > 0 && { title: "Possible duplicate students", note: `${duplicates} accounts share a mobile number`, href: "/admin/students/all?view=duplicates", action: "Review" },
    approvals.names > 0 && { title: "College and university names to check", note: `${approvals.names} typed by students`, href: "/admin/institutions", action: "Review" },
    delayed.length > 0 && { title: "Applications past the company's time limit", note: `${plural(delayed.length, "candidate")} waiting`, href: "/admin/applications/all?view=delayed", action: "View" },
    mismatches > 0 && { title: "Stages and offers that don't match", note: plural(mismatches, "application"), href: "/admin/applications/all?view=mismatch", action: "View" },
    isSuper && withoutMfa > 0 && { title: "Two-factor sign-in for admins", note: `Off for ${plural(withoutMfa, "admin")}`, href: "/admin/admins", action: "View" },
  ];
  const shown = (list: (PlatformNote | false)[]) => list.filter((x): x is PlatformNote => !!x);
  return { alerts: shown(alerts), suggestions: shown(suggestions) };
}

export async function commandCenter(actor: Actor | null, now = new Date()) {
  requireAdmin(actor);
  const [users, students, colleges, employers, jobs, pendingColleges, pendingEmployers, drivesThisWeek, notes, applications, offers, plans] = await Promise.all([
    db.user.count(), // every account: students, college and company staff, and admins
    db.studentProfile.count(),
    db.organization.count({ where: { type: "COLLEGE" } }),
    db.organization.count({ where: { type: "COMPANY" } }),
    db.job.count({ where: { status: "PUBLISHED", moderationStatus: { not: "REMOVED" } } }),
    db.organization.count({ where: { type: "COLLEGE", ...awaitingApprovalWhere } }),
    db.organization.count({ where: { type: "COMPANY", ...awaitingApprovalWhere } }),
    db.placementDrive.count({ where: { status: { in: ["PUBLISHED", "ONGOING"] }, driveDate: thisWeek(now) } }),
    platformNotes(actor, now),
    db.application.count({ where: { stage: { in: ACTIVE_STAGES } } }),
    db.offer.count({ where: recordedOffersWhere }),
    db.subscription.count({ where: { plan: { not: "FREE" }, status: { in: ["ACTIVE", "TRIALING"] } } }),
  ]);
  return { users, students, colleges, employers, jobs, pendingColleges, pendingEmployers, drivesThisWeek, alerts: notes.alerts.length, suggestions: notes.suggestions.length, applications, offers, plans };
}

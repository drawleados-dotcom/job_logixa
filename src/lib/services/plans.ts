import type { BillingCycle, OrgType, PlanAudience, Prisma, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";
import { addMonths, addYears, endOfDay } from "date-fns";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify } from "../notify";
import { rateLimit } from "../rate-limit";
import type { Actor } from "../auth/actor";
import { ORG_ADMIN_ROLES, requireActor, requireOrg, requireStudent, requireSuperAdmin } from "../auth/guards";
import { confirmPassword } from "../auth/confirm-password";
import { BILLING_CYCLES, DEFAULT_PLANS, PLAN_AUDIENCES, planRequestSchema, planSchema, priceLabel, priceOf, subscriptionRuns, type PlanInfo, type PlanInput, type PlanRequestInput } from "../plans";
import { formatDate, plural } from "../utils";

// ───────── The plans on sale ─────────

/** Every plan, in order. Until a Super Admin saves one, the defaults. */
export async function listPlans(): Promise<PlanInfo[]> {
  const rows = await db.plan.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return rows.length ? rows : [...DEFAULT_PLANS];
}
const freePlan = (plans: PlanInfo[], audience: PlanAudience) => plans.find((p) => p.audience === audience && p.free) ?? DEFAULT_PLANS.find((p) => p.audience === audience && p.free)!;

/** The first change stores the defaults, so there is something to change. */
async function ensurePlans() {
  if (await db.plan.count()) return;
  await db.$transaction(DEFAULT_PLANS.map((p) => db.plan.create({ data: p })));
}

async function storedPlan(id: string) {
  await ensurePlans();
  const plan = await db.plan.findUnique({ where: { id } });
  if (!plan) throw new NotFoundError("Plan");
  return plan;
}

/** Creates a plan, or changes one. People already on it keep the price they agreed to. */
export async function savePlan(actor: Actor | null, id: string | null, input: PlanInput) {
  const admin = requireSuperAdmin(actor);
  const before = id ? await storedPlan(id) : null;
  const v = planSchema.parse({ ...input, free: before?.free ?? false, ...(before ? { audience: before.audience } : {}) });
  const data = { ...v, seats: PLAN_AUDIENCES[v.audience].seats ? v.seats : null, ...(v.free ? { monthlyPrice: null, yearlyPrice: null, active: true, highlighted: false } : {}) };
  if (!before) await ensurePlans();
  const last = before ? null : await db.plan.findFirst({ where: { audience: v.audience }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const saved = before ? await db.plan.update({ where: { id: before.id }, data }) : await db.plan.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  // One plan an audience is the popular one.
  if (saved.highlighted) await db.plan.updateMany({ where: { audience: saved.audience, id: { not: saved.id }, highlighted: true }, data: { highlighted: false } });
  const summary = (p: PlanInfo) => ({ name: p.name, monthly: p.monthlyPrice, yearly: p.yearlyPrice, seats: p.seats, shown: p.active });
  await audit({ actorId: admin.id, action: before ? "plan.updated" : "plan.created", entityType: "Plan", entityId: saved.id, meta: { audience: saved.audience, before: before ? summary(before) : null, after: summary(saved) } });
  return saved;
}

export async function setPlanActive(actor: Actor | null, id: string, active: boolean) {
  const admin = requireSuperAdmin(actor);
  const plan = await storedPlan(id);
  if (plan.free && !active) throw new AppError("The free plan is what everyone starts on, so it can't be hidden");
  await db.plan.update({ where: { id }, data: { active } });
  await audit({ actorId: admin.id, action: active ? "plan.shown" : "plan.hidden", entityType: "Plan", entityId: id, meta: { name: plan.name, audience: plan.audience } });
}

/** How many have each plan now (cancelled and ended ones don't count). */
async function planUse(now = new Date()) {
  const live = { status: { not: "CANCELLED" as const } };
  const [orgs, students] = await Promise.all([
    db.subscription.findMany({ where: { ...live, plan: "CUSTOM" }, select: { planId: true } }),
    db.studentSubscription.findMany({ where: live, select: { planId: true, status: true, renewsAt: true } }),
  ]);
  const use = new Map<string, number>();
  for (const s of [...orgs, ...students.filter((x) => subscriptionRuns(x, now))]) if (s.planId) use.set(s.planId, (use.get(s.planId) ?? 0) + 1);
  return use;
}

export async function deletePlan(actor: Actor | null, id: string, password: string) {
  const admin = requireSuperAdmin(actor);
  await confirmPassword(admin, password);
  const plan = await storedPlan(id);
  if (plan.free) throw new AppError("The free plan is what everyone starts on, so it can't be deleted");
  const [use, waiting, onlyHere] = await Promise.all([
    planUse(), db.planRequest.count({ where: { planId: id, status: "OPEN" } }),
    db.resumeTemplate.findMany({ where: { everyPlan: false, planIds: { has: id } }, select: { id: true, name: true, planIds: true } }),
  ]);
  const n = use.get(id) ?? 0;
  if (n) throw new AppError(`${plural(n, PLAN_AUDIENCES[plan.audience].one)} ${n === 1 ? "is" : "are"} on this plan. Hide it instead, so nobody new can choose it`);
  if (waiting) throw new AppError(`${plural(waiting, "request")} for this plan ${waiting === 1 ? "is" : "are"} waiting. Decide on ${waiting === 1 ? "it" : "them"} first`);
  await db.$transaction([
    // Its resume templates stay with their other plans; one with no plan left is hidden, not given to everyone.
    ...onlyHere.map((t) => { const planIds = t.planIds.filter((x) => x !== id); return db.resumeTemplate.update({ where: { id: t.id }, data: { planIds, ...(planIds.length ? {} : { active: false }) } }); }),
    db.plan.delete({ where: { id } }),
  ]);
  await audit({ actorId: admin.id, action: "plan.deleted", entityType: "Plan", entityId: id, meta: { name: plan.name, audience: plan.audience } });
}

/** The plans screen: one audience's plans, with how many are on each. */
export async function plansForAdmin(actor: Actor | null, audience: PlanAudience) {
  requireSuperAdmin(actor);
  const [plans, use, requests] = await Promise.all([listPlans(), planUse(), db.planRequest.count({ where: { status: "OPEN" } })]);
  return { requests, plans: plans.filter((p) => p.audience === audience).map((p) => ({ ...p, subscribers: use.get(p.id) ?? 0 })) };
}

// ───────── Whose plan is it ─────────

/** The plan a student is on now: their paid one until its last day, otherwise the free one. */
export async function studentPlan(studentId: string, now = new Date()) {
  const [plans, sub] = await Promise.all([listPlans(), db.studentSubscription.findUnique({ where: { studentId } })]);
  const free = freePlan(plans, "STUDENT");
  const runs = subscriptionRuns(sub, now);
  return { plans, sub, planId: runs ? sub!.planId : free.id, name: runs ? sub!.planName : free.name };
}

type Subject = { audience: PlanAudience; studentId: string | null; orgId: string | null; canRequest: boolean };
function subjectOf(actor: Actor | null): Subject {
  const a = requireActor(actor);
  if (a.role === "STUDENT") return { audience: "STUDENT", studentId: requireStudent(a).studentId, orgId: null, canRequest: true };
  const type: OrgType = a.org?.type ?? "COMPANY";
  const { orgId, memberRole } = requireOrg(a, type);
  return { audience: type, studentId: null, orgId, canRequest: ORG_ADMIN_ROLES.includes(memberRole) };
}
const ownRequests = (s: Subject) => (s.studentId ? { studentId: s.studentId } : { orgId: s.orgId! });

/** The Plans page of a student, a college or a company. */
export async function plansPage(actor: Actor | null, now = new Date()) {
  const s = subjectOf(actor);
  const [all, request, student, org] = await Promise.all([
    listPlans(),
    db.planRequest.findFirst({ where: { ...ownRequests(s), status: "OPEN" }, orderBy: { createdAt: "desc" } }),
    s.studentId ? db.studentSubscription.findUnique({ where: { studentId: s.studentId } }) : null,
    s.orgId ? db.subscription.findUnique({ where: { orgId: s.orgId } }) : null,
  ]);
  const free = freePlan(all, s.audience);
  const runs = s.studentId ? subscriptionRuns(student, now) : !!org && org.status !== "CANCELLED" && org.plan !== "FREE";
  const sub = runs ? student ?? org : null;
  const currentId = sub ? sub.planId : free.id; // null: one of the older fixed plans
  return {
    audience: s.audience, canRequest: s.canRequest, currentId,
    current: sub ? { name: sub.planName ?? null, legacy: org?.plan ?? null, status: sub.status, price: sub.price, cycle: sub.cycle, renewsAt: sub.renewsAt } : null,
    request: request && { id: request.id, planId: request.planId, planName: request.planName, price: request.price, cycle: request.cycle, createdAt: request.createdAt },
    // The plan they are on stays listed after it has been hidden.
    plans: all.filter((p) => p.audience === s.audience && (p.active || p.id === currentId)),
  };
}

// ───────── Asking for a plan ─────────

export async function requestPlan(actor: Actor | null, input: PlanRequestInput) {
  const s = subjectOf(actor);
  if (!s.canRequest) throw new ForbiddenError("Ask an owner or admin of your team to choose a plan");
  const v = planRequestSchema.parse(input);
  rateLimit(`plan-request:${actor!.id}`, 10, 60 * 60_000);
  const plan = (await listPlans()).find((p) => p.id === v.planId && p.audience === s.audience && p.active && !p.free);
  if (!plan) throw new AppError("That plan is no longer offered. Refresh the page to see the current ones");
  const price = priceOf(plan, v.cycle);
  if (!price) throw new AppError(`${plan.name} isn't sold by the ${v.cycle === "MONTHLY" ? "month" : "year"}`);
  const request = await db.$transaction(async (tx) => {
    // One request at a time: a new choice replaces the one still waiting.
    await tx.planRequest.updateMany({ where: { ...ownRequests(s), status: "OPEN" }, data: { status: "CANCELLED", decidedAt: new Date() } });
    return tx.planRequest.create({ data: { audience: s.audience, ...ownRequests(s), requestedById: actor!.id, planId: plan.id, planName: plan.name, cycle: v.cycle, price } });
  });
  await audit({ actorId: actor!.id, orgId: s.orgId, action: "plan.requested", entityType: "PlanRequest", entityId: request.id, meta: { plan: plan.name, cycle: v.cycle, price } });
  const admins = await db.user.findMany({ where: { role: "SUPER_ADMIN", status: "ACTIVE" }, select: { id: true } });
  await notify({ userIds: admins.map((a) => a.id), type: "plan.requested", title: `Plan request: ${plan.name}`, body: `${s.orgId ? actor!.org!.name : actor!.name} asked for the ${plan.name} plan at ${priceLabel(price, v.cycle)}.`, link: `/admin/plans/requests#${s.studentId ?? s.orgId}` }); // names who asked, so it goes when their account is deleted
  return request;
}

export async function cancelPlanRequest(actor: Actor | null) {
  const s = subjectOf(actor);
  if (!s.canRequest) throw new ForbiddenError();
  const r = await db.planRequest.updateMany({ where: { ...ownRequests(s), status: "OPEN" }, data: { status: "CANCELLED", decidedAt: new Date() } });
  if (!r.count) throw new NotFoundError("Request");
}

/** Requests for the Super Admin: the ones waiting first in, first out; the others newest first. */
export async function listPlanRequests(actor: Actor | null, o: { open: boolean; audience?: PlanAudience }) {
  requireSuperAdmin(actor);
  const rows = await db.planRequest.findMany({
    where: { status: o.open ? "OPEN" : { not: "OPEN" }, ...(o.audience ? { audience: o.audience } : {}) },
    orderBy: { createdAt: o.open ? "asc" : "desc" }, take: 200,
    include: { student: { select: { phone: true, user: { select: { name: true, email: true, phone: true } } } }, org: { select: { id: true, name: true, officialEmail: true } } },
  });
  const people = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.requestedById))] } }, select: { id: true, name: true, email: true, phone: true } });
  return rows.map(({ student, org, ...r }) => {
    const by = people.find((p) => p.id === r.requestedById);
    return { ...r, who: org?.name ?? student?.user.name ?? "Deleted account", by: org ? by?.name ?? null : null, email: by?.email ?? org?.officialEmail ?? null, phone: by?.phone ?? student?.phone ?? null };
  });
}

const endOf = (from: Date, cycle: BillingCycle) => (cycle === "MONTHLY" ? addMonths(from, 1) : addYears(from, 1));
/** A renewal carries on from the plan's last day; anything else starts today. */
const startOf = (sub: { planId: string | null; status: string; renewsAt: Date | null } | null, planId: string, now: Date) =>
  sub && sub.planId === planId && sub.status !== "CANCELLED" && sub.renewsAt && sub.renewsAt > now ? sub.renewsAt : now;

/** Activates the plan that was asked for, once it has been paid, or declines the request. */
export async function decidePlanRequest(actor: Actor | null, id: string, approve: boolean, note?: string, now = new Date()) {
  const admin = requireSuperAdmin(actor);
  const r = await db.planRequest.findUnique({ where: { id } });
  if (!r) throw new NotFoundError("Request");
  const text = note?.trim().slice(0, 500) || null;
  const plan = (await listPlans()).find((p) => p.id === r.planId);
  if (approve && !plan) throw new AppError("This plan has been deleted. Decline the request, and ask them to choose another");
  const until = await db.$transaction(async (tx) => {
    // Only a request still waiting can be decided, so two admins can't both do it.
    const claimed = await tx.planRequest.updateMany({ where: { id, status: "OPEN" }, data: { status: approve ? "APPROVED" : "DECLINED", note: text, decidedById: admin.id, decidedAt: now } });
    if (!claimed.count) throw new AppError("This request has already been decided or was cancelled");
    if (!approve) return null;
    const bought = { planId: r.planId, planName: r.planName, price: r.price, cycle: r.cycle, status: "ACTIVE" as const };
    if (r.studentId) {
      const sub = await tx.studentSubscription.findUnique({ where: { studentId: r.studentId } });
      const data = { ...bought, renewsAt: endOf(startOf(sub, r.planId, now), r.cycle) };
      await tx.studentSubscription.upsert({ where: { studentId: r.studentId }, update: data, create: { ...data, studentId: r.studentId } });
      return data.renewsAt;
    }
    const sub = await tx.subscription.findUnique({ where: { orgId: r.orgId! } });
    const data = { ...bought, plan: "CUSTOM" as const, seats: plan!.seats ?? sub?.seats ?? 3, renewsAt: endOf(startOf(sub, r.planId, now), r.cycle) };
    await tx.subscription.upsert({ where: { orgId: r.orgId! }, update: data, create: { ...data, orgId: r.orgId! } });
    return data.renewsAt;
  });
  await audit({ actorId: admin.id, orgId: r.orgId, action: approve ? "plan.request_approved" : "plan.request_declined", entityType: "PlanRequest", entityId: id, meta: { plan: r.planName, cycle: r.cycle, price: r.price, note: text } });
  await notify({
    userIds: [r.requestedById], type: "plan.decided", link: `${PLAN_AUDIENCES[r.audience].base}/plans`,
    title: approve ? `Your ${r.planName} plan is active` : `Your request for the ${r.planName} plan was declined`,
    body: [approve ? `It runs until ${formatDate(until!, undefined, "UTC")}.` : null, text].filter(Boolean).join(" ") || undefined,
  });
}

// ───────── Set by hand ─────────

const byHand = z.object({ planId: z.string().min(1).max(60), cycle: z.enum(BILLING_CYCLES).nullish(), status: z.enum(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"]), renewsAt: z.coerce.date().nullish() });
export type StudentSubscriptionInput = { planId: string; cycle?: BillingCycle | null; status: SubscriptionStatus; renewsAt?: Date | string | null };

/** What a subscription stores for a plan picked from the list. The same plan and period keep the price agreed before. */
export function boughtPlan(plans: PlanInfo[], audience: PlanAudience, planId: string, cycle: BillingCycle | null | undefined, before?: { planId: string | null; planName: string | null; cycle: BillingCycle | null; price: number | null } | null) {
  const plan = plans.find((p) => p.id === planId && p.audience === audience);
  if (plan?.free) return { planId: plan.id, planName: plan.name, cycle: null, price: null, free: true };
  const period = cycle ?? before?.cycle ?? null;
  if (before?.planId === planId && before.cycle === period) return { planId, planName: before.planName!, cycle: period, price: before.price, free: false };
  if (!plan) throw new NotFoundError("Plan");
  const use = period && priceOf(plan, period) ? period : plan.monthlyPrice ? "MONTHLY" as const : "YEARLY" as const;
  return { planId: plan.id, planName: plan.name, cycle: use, price: priceOf(plan, use), free: false };
}

/** Gives a student a plan, or changes or ends the one they have. The free plan removes it. */
export async function setStudentPlan(actor: Actor | null, studentId: string, input: StudentSubscriptionInput) {
  const admin = requireSuperAdmin(actor);
  const v = byHand.parse(input);
  const [student, before, plans] = await Promise.all([db.studentProfile.findUnique({ where: { id: studentId }, select: { id: true } }), db.studentSubscription.findUnique({ where: { studentId } }), listPlans()]);
  if (!student) throw new NotFoundError("Student");
  const { free, ...plan } = boughtPlan(plans, "STUDENT", v.planId, v.cycle, before);
  if (free) await db.studentSubscription.deleteMany({ where: { studentId } });
  else {
    const data = { ...plan, status: v.status, renewsAt: v.renewsAt ? endOfDay(v.renewsAt) : null };
    await db.studentSubscription.upsert({ where: { studentId }, update: data, create: { ...data, studentId } });
  }
  await audit({ actorId: admin.id, action: "subscription.updated", entityType: "StudentProfile", entityId: studentId, meta: { before: before ? { plan: before.planName, status: before.status } : null, after: { plan: plan.planName, status: free ? null : v.status } } });
}

/** Students for the subscriptions screen: those with a plan, or anyone found by name or email. */
export async function studentSubscriptions(actor: Actor | null, o: { q?: string; status?: SubscriptionStatus }) {
  requireSuperAdmin(actor);
  const q = o.q?.trim();
  const where: Prisma.StudentProfileWhereInput = {
    ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } } : {}),
    ...(o.status ? { subscription: { is: { status: o.status } } } : q ? {} : { subscription: { isNot: null } }),
  };
  return db.studentProfile.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, user: { select: { name: true, email: true } }, subscription: true } });
}

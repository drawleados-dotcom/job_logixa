import { addMonths, addYears } from "date-fns";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { DEFAULT_PLANS, PLAN_AUDIENCE_IDS, yearlySaving, type PlanInput } from "@/lib/plans";
import { DEFAULT_TEMPLATE_ROWS, LAYOUT_COLORS, RESUME_TEMPLATES } from "@/lib/resume-templates";
import { layoutResume } from "@/lib/resume-pdf";
import { SAMPLE_RESUME } from "@/lib/resume-sample";
import { deleteOrganizations, deleteStudentAccount, updateSubscription } from "@/lib/services/admin";
import { inviteMember } from "@/lib/services/org";
import {
  cancelPlanRequest, decidePlanRequest, deletePlan, listPlanRequests, listPlans, plansForAdmin, plansPage, requestPlan, savePlan, setPlanActive, setStudentPlan, studentPlan, studentSubscriptions,
} from "@/lib/services/plans";
import { deleteTemplate, listTemplates, saveTemplate, setTemplateActive, templateCounts, templatesForAdmin, templatesForStudent } from "@/lib/services/resume-templates";
import { buildResume, downloadResume, resumeBuilderStart } from "@/lib/services/student";
import { PASSWORD, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

const planInput = (over: Partial<PlanInput> = {}): PlanInput => ({ audience: "STUDENT", name: "Gold", monthlyPrice: 150, yearlyPrice: 1500, features: "Line one\n\nLine two\nLine one", active: true, ...over });
const template = { layout: "executive" as const, name: "Forest", description: "A green executive", color: "#14532d", bandColor: null, everyPlan: true, planIds: [] };
const details = {
  fullName: "Priya Sharma", email: "priya@student.test", phone: "+91 98765 43210", location: "Chennai", links: "github.com/priya", summary: "Final-year student who builds web apps.", skills: "React, SQL",
  includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true,
};

let admin: Actor, student: Actor, company: Actor, college: Actor;
beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  student = await makeStudent("Priya Sharma", "priya@student.test");
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  college = await makeCollege(admin, "Anna Tech", "tpo@anna.test");
});
// Every test starts from the defaults, with nobody on a paid plan.
beforeEach(async () => {
  await db.planRequest.deleteMany(); await db.studentSubscription.deleteMany(); await db.plan.deleteMany(); await db.resumeTemplate.deleteMany();
  await db.subscription.updateMany({ data: { plan: "FREE", planId: null, planName: null, price: null, cycle: null, seats: 3, status: "ACTIVE", renewsAt: null } });
});
const openRequest = async (a: Actor, planId: string, cycle: "MONTHLY" | "YEARLY" = "MONTHLY") => { await setPlanActive(admin, planId, true); return requestPlan(a, { planId, cycle }); };

describe("Plans", () => {
  it("gives each audience its own plans, and sells none until the Super Admin shows it", async () => {
    for (const [a, audience] of [[student, "STUDENT"], [college, "COLLEGE"], [company, "COMPANY"]] as const) {
      const page = await plansPage(a);
      expect(page).toMatchObject({ audience, current: null, request: null, canRequest: true });
      expect(page.plans.map((p) => [p.audience, p.free])).toEqual([[audience, true]]);
      expect(page.currentId).toBe(page.plans[0]!.id);
    }
    const prices = PLAN_AUDIENCE_IDS.map((x) => DEFAULT_PLANS.filter((p) => p.audience === x && !p.free).map((p) => p.monthlyPrice));
    expect(new Set(prices.flat()).size).toBe(6);
    expect(await db.plan.count()).toBe(0);
  });

  it("lets only the Super Admin change them", async () => {
    const ops = { ...admin, role: "PLATFORM_ADMIN" } as Actor;
    for (const a of [student, company, college, ops, null]) {
      await expect(savePlan(a, null, planInput())).rejects.toThrow();
      await expect(savePlan(a, "student-plus", planInput())).rejects.toThrow();
      await expect(setPlanActive(a, "student-plus", true)).rejects.toThrow();
      await expect(deletePlan(a, "student-plus", PASSWORD)).rejects.toThrow();
      await expect(plansForAdmin(a, "STUDENT")).rejects.toThrow();
      await expect(listPlanRequests(a, { open: true })).rejects.toThrow();
      await expect(setStudentPlan(a, student.studentId!, { planId: "student-pro", status: "ACTIVE" })).rejects.toThrow();
    }
    expect(await db.plan.count()).toBe(0);
  });

  it("adds, edits, shows and deletes a plan", async () => {
    const gold = await savePlan(admin, null, planInput({ highlighted: true, seats: 9 }));
    // Students have no team, so no seats; the defaults are kept alongside.
    expect(gold).toMatchObject({ name: "Gold", monthlyPrice: 150, features: ["Line one", "Line two"], seats: null, free: false, sortOrder: 3 });
    expect((await plansPage(student)).plans.map((p) => p.name)).toEqual(["Free", "Gold"]);
    expect((await listPlans()).filter((p) => p.audience === "STUDENT" && p.highlighted).map((p) => p.name)).toEqual(["Gold"]);
    expect((await plansPage(company)).plans.map((p) => p.name)).toEqual(["Free"]);
    // The audience of a plan can't change.
    expect(await savePlan(admin, gold.id, planInput({ name: "Gold+", yearlyPrice: null, monthlyPrice: 175, audience: "COMPANY" }))).toMatchObject({ audience: "STUDENT", name: "Gold+", monthlyPrice: 175, yearlyPrice: null });
    await deletePlan(admin, gold.id, PASSWORD);
    expect((await listPlans()).map((p) => p.id).sort()).toEqual(DEFAULT_PLANS.map((p) => p.id).sort());
  });

  it("needs a price on a paid plan, and never puts one on the free plan or hides it", async () => {
    await expect(savePlan(admin, null, planInput({ monthlyPrice: null, yearlyPrice: 0 }))).rejects.toThrow(/monthly or a yearly price/);
    await expect(savePlan(admin, null, planInput({ monthlyPrice: -5 }))).rejects.toThrow();
    await expect(savePlan(admin, null, planInput({ monthlyPrice: 9.5 }))).rejects.toThrow(/whole rupees/);
    expect(await savePlan(admin, "student-free", planInput({ name: "Starter", active: false }))).toMatchObject({ name: "Starter", free: true, active: true, monthlyPrice: null, yearlyPrice: null });
    await expect(setPlanActive(admin, "student-free", false)).rejects.toThrow(/can't be hidden/);
    await expect(deletePlan(admin, "student-free", PASSWORD)).rejects.toThrow(/can't be deleted/);
  });

  it("works out what a year saves", () => {
    expect(yearlySaving({ monthlyPrice: 100, yearlyPrice: 900 })).toBe(25);
    expect(yearlySaving({ monthlyPrice: 100, yearlyPrice: 1300 })).toBe(0);
    expect(yearlySaving({ monthlyPrice: null, yearlyPrice: 900 })).toBe(0);
  });
});

describe("Asking for a plan", () => {
  it("can't be a hidden, free or someone else's plan, nor a period it isn't sold for", async () => {
    await expect(requestPlan(student, { planId: "student-plus", cycle: "MONTHLY" })).rejects.toThrow(/no longer offered/);
    await expect(requestPlan(student, { planId: "student-free", cycle: "MONTHLY" })).rejects.toThrow(/no longer offered/);
    await setPlanActive(admin, "company-growth", true);
    await expect(requestPlan(student, { planId: "company-growth", cycle: "MONTHLY" })).rejects.toThrow(/no longer offered/);
    const yearly = await savePlan(admin, null, planInput({ monthlyPrice: null }));
    await expect(requestPlan(student, { planId: yearly.id, cycle: "MONTHLY" })).rejects.toThrow(/isn't sold by the month/);
    await expect(requestPlan(admin, { planId: yearly.id, cycle: "YEARLY" })).rejects.toThrow();
  });

  it("changes nothing until the Super Admin activates it, then runs for the period paid for", async () => {
    const r = await openRequest(student, "student-plus");
    expect(r).toMatchObject({ price: 99, planName: "Plus", status: "OPEN" });
    expect((await plansPage(student)).request).toMatchObject({ planId: "student-plus" });
    expect((await studentPlan(student.studentId!)).name).toBe("Free");
    expect(await db.notification.count({ where: { userId: admin.id, type: "plan.requested" } })).toBeGreaterThan(0);
    expect(await listPlanRequests(admin, { open: true })).toMatchObject([{ who: "Priya Sharma", by: null, email: "priya@student.test" }]);
    await expect(decidePlanRequest(student, r.id, true)).rejects.toThrow();

    const now = new Date();
    await decidePlanRequest(admin, r.id, true, "Paid by UPI", now);
    expect(await studentPlan(student.studentId!)).toMatchObject({ planId: "student-plus", name: "Plus", sub: { price: 99, renewsAt: addMonths(now, 1) } });
    expect(await plansPage(student)).toMatchObject({ request: null, currentId: "student-plus", current: { name: "Plus", price: 99 } });
    expect(await db.notification.findFirst({ where: { userId: student.id, type: "plan.decided" } })).toMatchObject({ title: "Your Plus plan is active", link: "/student/plans" });
    await expect(decidePlanRequest(admin, r.id, true)).rejects.toThrow(/already been decided/);
    // On its last day it goes back to Free by itself.
    expect((await studentPlan(student.studentId!, addMonths(now, 2))).name).toBe("Free");
    expect((await plansPage(student, addMonths(now, 2))).currentId).toBe("student-free");
  });

  it("adds a renewal to the days left, and starts another plan today", async () => {
    const now = new Date();
    await decidePlanRequest(admin, (await openRequest(student, "student-plus")).id, true, undefined, now);
    await decidePlanRequest(admin, (await openRequest(student, "student-plus", "YEARLY")).id, true, undefined, now);
    expect((await studentPlan(student.studentId!)).sub).toMatchObject({ cycle: "YEARLY", price: 999, renewsAt: addYears(addMonths(now, 1), 1) });
    await decidePlanRequest(admin, (await openRequest(student, "student-pro")).id, true, undefined, now);
    expect((await studentPlan(student.studentId!)).sub).toMatchObject({ planName: "Pro", renewsAt: addMonths(now, 1) });
  });

  it("activates only once when two admins press it together", async () => {
    const r = await openRequest(student, "student-plus");
    const both = await Promise.allSettled([decidePlanRequest(admin, r.id, true), decidePlanRequest(admin, r.id, true)]);
    expect(both.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(+(await studentPlan(student.studentId!)).sub!.renewsAt!).toBeLessThan(+addMonths(new Date(), 1) + 60_000);
  });

  it("keeps one request at a time, which can be cancelled or declined with a reason", async () => {
    const first = await openRequest(student, "student-plus");
    const second = await openRequest(student, "student-pro");
    expect(await db.planRequest.findUnique({ where: { id: first.id } })).toMatchObject({ status: "CANCELLED" });
    await expect(decidePlanRequest(admin, first.id, true)).rejects.toThrow(/was cancelled/);
    await decidePlanRequest(admin, second.id, false, "Payment not received");
    expect((await studentPlan(student.studentId!)).name).toBe("Free");
    expect(await db.notification.findFirst({ where: { userId: student.id, title: { contains: "declined" } } })).toMatchObject({ body: "Payment not received" });
    await openRequest(student, "student-plus");
    await cancelPlanRequest(student);
    await expect(cancelPlanRequest(student)).rejects.toThrow();
    expect(await listPlanRequests(admin, { open: true })).toEqual([]);
    expect(await listPlanRequests(admin, { open: false })).toHaveLength(3);
  });

  it("charges the price when they asked, and later changes don't touch it", async () => {
    const r = await openRequest(company, "company-growth");
    await savePlan(admin, "company-growth", planInput({ audience: "COMPANY", name: "Growth", monthlyPrice: 5000, seats: 12 }));
    await decidePlanRequest(admin, r.id, true);
    expect((await plansPage(company)).current).toMatchObject({ price: 2999 });
    expect((await plansPage(company)).plans.find((p) => p.id === "company-growth")).toMatchObject({ monthlyPrice: 5000 });
  });

  it("gives an organization its seats, and only its owner or admin can ask", async () => {
    const orgId = company.org!.id;
    await expect(requestPlan({ ...company, memberRole: "RECRUITER" }, { planId: "company-growth", cycle: "MONTHLY" })).rejects.toThrow(/owner or admin/);
    await inviteMember(company, { email: "one@nimbus.test", role: "RECRUITER" });
    await inviteMember(company, { email: "two@nimbus.test", role: "RECRUITER" });
    await expect(inviteMember(company, { email: "three@nimbus.test", role: "RECRUITER" })).rejects.toThrow(/Free plan allows 3 team seats/);
    await decidePlanRequest(admin, (await openRequest(company, "company-growth", "YEARLY")).id, true);
    expect(await db.subscription.findUnique({ where: { orgId } })).toMatchObject({ plan: "CUSTOM", planName: "Growth", seats: 10, price: 29999 });
    await inviteMember(company, { email: "three@nimbus.test", role: "RECRUITER" });
    expect((await plansPage(college)).currentId).toBe("college-free");
  });

  it("can't delete a plan someone has or is waiting for, but can hide it", async () => {
    const r = await openRequest(student, "student-plus");
    await expect(deletePlan(admin, "student-plus", PASSWORD)).rejects.toThrow(/waiting/);
    await decidePlanRequest(admin, r.id, true);
    await expect(deletePlan(admin, "student-plus", PASSWORD)).rejects.toThrow(/1 student is on this plan/);
    expect((await plansForAdmin(admin, "STUDENT")).plans.find((p) => p.id === "student-plus")!.subscribers).toBe(1);
    await setPlanActive(admin, "student-plus", false);
    // Still listed for the student who has it.
    expect((await plansPage(student)).plans.map((p) => p.name)).toEqual(["Free", "Plus"]);
  });
});

describe("Plans set by hand", () => {
  it("gives a student a plan and takes it away", async () => {
    const id = student.studentId!;
    await setStudentPlan(admin, id, { planId: "student-pro", cycle: "YEARLY", status: "ACTIVE", renewsAt: null });
    expect(await studentPlan(id)).toMatchObject({ name: "Pro", sub: { price: 1999 } });
    expect(await studentSubscriptions(admin, {})).toHaveLength(1);
    await setStudentPlan(admin, id, { planId: "student-pro", status: "CANCELLED" });
    expect((await studentPlan(id)).name).toBe("Free");
    await setStudentPlan(admin, id, { planId: "student-free", status: "ACTIVE" });
    expect(await studentSubscriptions(admin, {})).toHaveLength(0);
    expect(await studentSubscriptions(admin, { q: "priya" })).toHaveLength(1);
    await expect(setStudentPlan(admin, id, { planId: "company-growth", status: "ACTIVE" })).rejects.toThrow();
  });

  it("changes an organization's plan, and keeps a free one free when only its seats change", async () => {
    const orgId = company.org!.id, sub = () => db.subscription.findUnique({ where: { orgId } });
    for (const seats of [4, 5]) {
      await updateSubscription(admin, orgId, { planId: "company-free", status: "ACTIVE", seats });
      expect(await sub()).toMatchObject({ plan: "FREE", planName: "Free", price: null, seats });
    }
    await updateSubscription(admin, orgId, { planId: "company-business", cycle: "YEARLY", status: "ACTIVE", seats: 40 });
    expect(await sub()).toMatchObject({ plan: "CUSTOM", planName: "Business", price: 79999, seats: 40 });
    // The older fixed plans can still be kept.
    await updateSubscription(admin, orgId, { plan: "ENTERPRISE", status: "ACTIVE", seats: 50 });
    expect(await sub()).toMatchObject({ plan: "ENTERPRISE", planId: null, planName: null, price: null });
    expect(await plansPage(company)).toMatchObject({ currentId: null, current: { legacy: "ENTERPRISE" } });
    await expect(updateSubscription(admin, orgId, { planId: "student-pro", status: "ACTIVE", seats: 3 })).rejects.toThrow();
  });
});

describe("Resume templates of the Super Admin", () => {
  it("starts with the built-in ones, for every student", async () => {
    const mine = await templatesForStudent(student.studentId!);
    expect(mine.map((t) => t.id)).toEqual(RESUME_TEMPLATES.map((t) => t.id));
    expect(mine.every((t) => !t.locked)).toBe(true);
  });

  it("lets only the Super Admin change them", async () => {
    for (const a of [student, company, { ...admin, role: "PLATFORM_ADMIN" } as Actor, null]) {
      await expect(saveTemplate(a, null, template)).rejects.toThrow();
      await expect(setTemplateActive(a, "executive", false)).rejects.toThrow();
      await expect(deleteTemplate(a, "executive", PASSWORD)).rejects.toThrow();
      await expect(templatesForAdmin(a)).rejects.toThrow();
    }
  });

  it("adds a layout in other colours, which students can then use", async () => {
    const own = LAYOUT_COLORS.executive;
    const saved = await saveTemplate(admin, null, template);
    expect(saved).toMatchObject({ name: "Forest", layout: "executive", color: "#14532d" });
    expect(await listTemplates()).toHaveLength(DEFAULT_TEMPLATE_ROWS.length + 1);
    const start = await resumeBuilderStart(student);
    expect(start.templates.at(-1)).toMatchObject({ id: saved.id, name: "Forest", locked: null });
    const kind = start.templates.at(-1)!.kinds[0]!;
    const colors = JSON.stringify(start.previews[kind][saved.id]);
    expect(colors).toContain("#14532d");
    expect(colors).not.toContain(own.color);
    expect((await downloadResume(student, { ...details, template: saved.id, kind })).subarray(0, 5).toString()).toBe("%PDF-");
    // The same colours as the layout's own are drawn exactly as before.
    expect(await saveTemplate(admin, saved.id, { ...template, color: own.color })).toMatchObject({ color: null });
    await expect(saveTemplate(admin, null, { ...template, color: "#ffff00" })).rejects.toThrow(/darker colour/);
    await expect(saveTemplate(admin, null, { ...template, layout: "unknown" as never })).rejects.toThrow();
  });

  it("draws every layout in any colours", async () => {
    for (const t of RESUME_TEMPLATES) {
      const own = JSON.stringify(await layoutResume(SAMPLE_RESUME, t.id, t.kinds[0]));
      expect(JSON.stringify(await layoutResume(SAMPLE_RESUME, t.id, t.kinds[0], { color: null, bandColor: null }))).toBe(own);
      expect(JSON.stringify(await layoutResume(SAMPLE_RESUME, t.id, t.kinds[0], { color: "#7c2d12", bandColor: "#fde68a" }))).not.toBe(own);
    }
  });

  it("hides and deletes templates, except the one the builder starts on", async () => {
    await setTemplateActive(admin, "executive", false);
    await deleteTemplate(admin, "profile", PASSWORD);
    const ids = (await templatesForStudent(student.studentId!)).map((t) => t.id);
    expect(ids).not.toContain("executive");
    expect(ids).not.toContain("profile");
    for (const id of ["executive", "profile"]) await expect(downloadResume(student, { ...details, template: id, kind: "resume" })).rejects.toThrow(/no longer offered/);
    await expect(setTemplateActive(admin, "classic", false)).rejects.toThrow(/can't be hidden/);
    await expect(deleteTemplate(admin, "classic", PASSWORD)).rejects.toThrow(/can't be deleted/);
    // Classic can be renamed and recoloured, but stays for everyone.
    expect(await saveTemplate(admin, "classic", { ...template, name: "Simple", everyPlan: false, planIds: ["student-pro"] })).toMatchObject({ layout: "classic", name: "Simple", everyPlan: true, planIds: [] });
  });

  it("locks a plan's template for students without that plan, on the server too", async () => {
    await setPlanActive(admin, "student-pro", true);
    const saved = await saveTemplate(admin, null, { ...template, everyPlan: false, planIds: ["student-pro"] });
    const id = student.studentId!, kind = "resume" as const;
    const mine = async () => (await templatesForStudent(id)).find((t) => t.id === saved.id);
    expect(await mine()).toMatchObject({ locked: ["Pro"] });
    await expect(downloadResume(student, { ...details, template: saved.id, kind })).rejects.toThrow(/comes with the Pro plan/);
    await expect(buildResume(student, { ...details, name: "Mine", template: saved.id, kind })).rejects.toThrow(/comes with the Pro plan/);
    const all = DEFAULT_TEMPLATE_ROWS.length;
    expect(await templateCounts(["student-free", "student-pro"])).toEqual({ "student-free": all, "student-pro": all + 1 });

    await decidePlanRequest(admin, (await requestPlan(student, { planId: "student-pro", cycle: "MONTHLY" })).id, true);
    expect(await mine()).toMatchObject({ locked: null });
    const resume = await buildResume(student, { ...details, name: "Mine", template: saved.id, kind });
    // Without the plan the template is locked again; the resume stays.
    await setStudentPlan(admin, id, { planId: "student-free", status: "ACTIVE" });
    expect(await mine()).toMatchObject({ locked: ["Pro"] });
    expect(await db.resume.count({ where: { id: resume.id } })).toBe(1);
    // Nobody can buy it any more, so it isn't shown.
    await setPlanActive(admin, "student-pro", false);
    expect(await mine()).toBeUndefined();
  });

  it("hides a template when its only plan is deleted, instead of giving it to everyone", async () => {
    const [one, two] = [await saveTemplate(admin, null, { ...template, everyPlan: false, planIds: ["student-pro"] }), await saveTemplate(admin, null, { ...template, name: "Both", everyPlan: false, planIds: ["student-pro", "student-plus"] })];
    await deletePlan(admin, "student-pro", PASSWORD);
    const row = (id: string) => db.resumeTemplate.findUnique({ where: { id } });
    expect(await row(one.id)).toMatchObject({ active: false, everyPlan: false, planIds: [] });
    expect(await row(two.id)).toMatchObject({ active: true, planIds: ["student-plus"] });
    await expect(setTemplateActive(admin, one.id, true)).rejects.toThrow(/No plan has this template/);
    await expect(saveTemplate(admin, null, { ...template, everyPlan: false, planIds: ["student-pro"] })).rejects.toThrow(/no longer exist/);
  });
});

describe("Deleted accounts", () => {
  it("take their plan, their requests and what was said about them with them", async () => {
    const [s, c] = [await makeStudent("Rahul Verma", "rahul@student.test"), await makeCompany(admin, "Orbit Labs", "hr@orbit.test")];
    for (const [a, planId] of [[s, "student-plus"], [c, "company-growth"]] as const) {
      await decidePlanRequest(admin, (await openRequest(a, planId)).id, true);
      await openRequest(a, planId);
    }
    await deleteStudentAccount(admin, s.id, PASSWORD);
    expect(await deleteOrganizations(admin, [c.org!.id], PASSWORD)).toMatchObject({ deleted: 1 });
    expect(await db.planRequest.count()).toBe(0);
    expect(await db.studentSubscription.count()).toBe(0);
    expect(await db.subscription.count({ where: { orgId: c.org!.id } })).toBe(0);
    expect(await db.notification.count({ where: { userId: admin.id, body: { contains: "Rahul" } } })).toBe(0);
  });
});

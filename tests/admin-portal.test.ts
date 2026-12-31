import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { archiveExpiredJobs, resetUserAccess, setOrgStatus, updateSetting, updateTicket } from "@/lib/services/admin";
import { aiOverview, applicationOverview, approvalOverview, billingOverview, commandCenter, communicationsOverview, contentOverview, delayedApplicationIds, driveConflicts, duplicateJobIds, jobOverview, mismatchWhere, orgOverview, overdueTicketsWhere, platformNotes, securityOverview, sharedPhones, studentOverview, supportOverview } from "@/lib/services/admin-overview";
import { analyticsReport, collegePerformance } from "@/lib/services/admin-analytics";
import { employerAnalytics, funnelAnalytics, studentAnalytics } from "@/lib/services/admin-analytics-detail";
import { parseRange } from "@/lib/services/analytics";
import { createPlatformAnnouncement } from "@/lib/services/announcements";
import { aiResumeToolsOn, aiUsage, recordAi } from "@/lib/services/ai";
import { noticeText } from "@/lib/services/notices";
import { createTicket, replyTicket } from "@/lib/services/org";
import { createJob, setJobStatus } from "@/lib/services/jobs";
import { applyToJob } from "@/lib/services/applications";
import { addUploadedResume } from "@/lib/services/student";
import { actor, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, ops: Actor, company: Actor, college: Actor, student: Actor, twin: Actor;
const day = 86400_000;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  ops = await actor((await db.user.create({ data: { email: "ops@test.local", name: "Ops", role: "PLATFORM_ADMIN", emailVerifiedAt: new Date(), onboardedAt: new Date() } })).id);
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  college = await makeCollege(admin, "Anna Tech", "tpo@anna.test");
  student = await makeStudent("Priya Sharma", "priya@admin.test");
  twin = await makeStudent("Priya S", "priya2@admin.test");
}, 60_000);

const liveJob = async (over: Record<string, unknown> = {}) => {
  const j = await createJob(company, jobInput({ questions: [], ...over }));
  await setJobStatus(company, j.id, "PUBLISHED");
  return j.id;
};

describe("every section's figures", () => {
  it("are for admins only", async () => {
    for (const f of [commandCenter, studentOverview, jobOverview, applicationOverview, approvalOverview, supportOverview, billingOverview, communicationsOverview, contentOverview, aiOverview, securityOverview, platformNotes]) {
      await expect(f(student)).rejects.toThrow();
      await expect(f(null)).rejects.toThrow();
      await expect(f(admin)).resolves.toBeTruthy();
      await expect(f(ops)).resolves.toBeTruthy();
    }
    await expect(orgOverview(student, "COMPANY")).rejects.toThrow();
    expect(await orgOverview(admin, "COLLEGE")).toMatchObject({ total: 1, verified: 1, pending: 0 });
  });

  it("count every account, and the colleges and employers still to be verified", async () => {
    // Two admins, a company owner, a placement officer and two students.
    expect(await commandCenter(admin)).toMatchObject({ users: 6, students: 2, colleges: 1, pendingColleges: 0, employers: 1, pendingEmployers: 0 });
    const waiting = await db.organization.create({ data: { type: "COLLEGE", name: "Waiting College", slug: "waiting-college", officialEmail: "tpo@waiting.test", status: "PENDING" } });
    expect(await commandCenter(admin)).toMatchObject({ colleges: 2, pendingColleges: 1, pendingEmployers: 0 });
    await db.organization.delete({ where: { id: waiting.id } });
  });

  it("count records from before a field was added, which don't have it at all", async () => {
    const ticket = await createTicket(student, { subject: "Old ticket", body: "From before tickets had a category", priority: "MEDIUM" });
    const item = await db.contentItem.create({ data: { kind: "BANNER", title: "Old banner", body: "Hello", published: true } });
    const before = await billingOverview(admin), unset = (collection: string, ...fields: string[]) => db.$runCommandRaw({ update: collection, updates: [{ q: {}, u: { $unset: Object.fromEntries(fields.map((f) => [f, ""])) }, multi: true }] });
    await unset("Subscription", "planId", "planName", "price", "cycle", "renewsAt", "notes");
    await unset("SupportTicket", "category");
    await unset("ContentItem", "audience");
    expect((await billingOverview(admin)).byPlan).toEqual(before.byPlan);
    expect(before.byPlan).toEqual([{ plan: "Free", count: 2 }]);
    expect((await supportOverview(admin)).open).toBe(1);
    expect((await contentOverview(admin)).banners).toBe(1);
    await db.supportTicket.delete({ where: { id: ticket.id } });
    await db.contentItem.delete({ where: { id: item.id } });
  });

  it("finds students who share a mobile number", async () => {
    expect(await sharedPhones()).toEqual([]);
    const phone = (await db.studentProfile.findUniqueOrThrow({ where: { id: student.studentId! } })).phone;
    await db.studentProfile.update({ where: { id: twin.studentId! }, data: { phone } });
    expect(await sharedPhones()).toEqual([phone]);
    expect(await studentOverview(admin)).toMatchObject({ registered: 2, duplicates: 2, flagged: 2 });
    await db.user.update({ where: { id: twin.id }, data: { status: "SUSPENDED" } });
    expect((await studentOverview(admin)).flagged).toBe(2); // counted once
    await db.user.update({ where: { id: twin.id }, data: { status: "ACTIVE" } });
  });

  it("finds jobs posted twice and drives that clash", async () => {
    const a = await liveJob({ title: "QA Engineer" }), b = await liveJob({ title: "qa engineer " });
    expect((await duplicateJobIds()).sort()).toEqual([a, b].sort());
    const on = new Date("2027-01-10T09:00:00");
    const drive = (id: string, collegeId: string, companies: string[], driveDate = on) => ({ id, collegeId, driveDate, companies: companies.map((companyId) => ({ companyId })) });
    expect([...driveConflicts([drive("1", "x", ["n"]), drive("2", "y", ["n"]), drive("3", "z", ["m"]), drive("4", "x", [], new Date(+on + day))])].sort()).toEqual(["1", "2"]);
  });
});

describe("applications", () => {
  it("finds the ones past the employer's limit, and the ones whose offer disagrees", async () => {
    const jobId = await liveJob({ title: "Backend Engineer" });
    const resume = await addUploadedResume(student, { key: "resumes/test/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
    const app = await applyToJob(student, { jobId, resumeId: resume.id, answers: {} });
    expect(await delayedApplicationIds()).toEqual([]);
    await db.application.update({ where: { id: app.id }, data: { stageChangedAt: new Date(Date.now() - 20 * day) } });
    expect(await delayedApplicationIds()).toEqual([app.id]);
    await db.organization.update({ where: { id: company.org!.id }, data: { recruitmentSla: { set: { screeningDays: 60, assessmentDays: 5, technicalInterviewDays: 4, hrInterviewDays: 3, offerApprovalDays: 5, offerAcceptanceDays: 7, candidateResponseDays: 2, statusUpdateDays: 7 } } } });
    expect(await delayedApplicationIds()).toEqual([]); // this employer allows more time

    const mismatches = () => db.application.count({ where: mismatchWhere });
    expect(await mismatches()).toBe(0);
    await db.application.update({ where: { id: app.id }, data: { stage: "OFFER_RELEASED" } });
    expect(await mismatches()).toBe(1); // no offer recorded
    await db.offer.create({ data: { applicationId: app.id, title: "Engineer", salary: 1, joiningDate: new Date(), status: "SENT", sentAt: new Date() } });
    expect(await mismatches()).toBe(0);
    await db.offer.update({ where: { applicationId: app.id }, data: { status: "ACCEPTED" } });
    await db.application.update({ where: { id: app.id }, data: { stage: "SELECTED" } });
    expect(await mismatches()).toBe(1);
  });

  it("archives only listings that are over and have nobody in progress", async () => {
    const closed = await liveJob({ title: "Closed role" }), past = await liveJob({ title: "Past role" }), open = await liveJob({ title: "Open role" });
    await setJobStatus(company, closed, "CLOSED");
    await db.job.update({ where: { id: past }, data: { deadline: new Date(Date.now() - 3 * day) } });
    const busy = await db.job.findFirstOrThrow({ where: { title: "Backend Engineer" } }); // a candidate is still in progress
    await db.job.update({ where: { id: busy.id }, data: { deadline: new Date(Date.now() - 3 * day) } });
    await expect(archiveExpiredJobs(company)).rejects.toThrow();
    expect(await archiveExpiredJobs(admin)).toBe(2);
    const status = async (id: string) => (await db.job.findUniqueOrThrow({ where: { id } })).status;
    expect(await Promise.all([closed, past, open, busy.id].map(status))).toEqual(["ARCHIVED", "ARCHIVED", "PUBLISHED", "PUBLISHED"]);
    expect(await db.auditLog.count({ where: { action: "job.archived", actorId: admin.id } })).toBe(2);
  });

  it("reports the funnel, narrowed by industry", async () => {
    const range = parseRange({}, 30);
    const all = await analyticsReport(admin, range, {});
    expect(all.funnel.map((s) => s.value)).toEqual([1, 0, 1, 1, 0]);
    expect((await analyticsReport(admin, range, { industry: "Banking" })).funnel[0]!.value).toBe(0);
    expect(await collegePerformance(admin, range, {})).toMatchObject([{ name: "Anna Tech", students: 0, rate: 0 }]);
    await expect(analyticsReport(college, range, {})).rejects.toThrow();
  });

  it("breaks the figures down for the analytics pages", async () => {
    const range = parseRange({}, 30);
    const sum = (trend: Record<string, unknown>[], key: string) => trend.reduce((s, d) => s + Number(d[key]), 0);
    await db.studentProfile.update({ where: { id: student.studentId! }, data: { skills: ["React", "react.js", "SQL"], graduationYear: 2026 } });
    await db.studentProfile.update({ where: { id: twin.studentId! }, data: { skills: ["React"], graduationYear: 2027 } });

    const s = await studentAnalytics(admin, range, {});
    expect(s.topApplicants).toMatchObject([{ name: "Priya Sharma", applications: 1 }]);
    expect(s.skills.map((x) => x.value)).toEqual([2, 1]); // two spellings on one profile count once
    expect(s.batches).toEqual([{ name: "2026", value: 1 }, { name: "2027", value: 1 }]);
    expect([sum(s.trend, "registrations"), sum(s.trend, "applications")]).toEqual([2, 1]);
    expect((await studentAnalytics(admin, range, { batch: 2027 })).topApplicants).toEqual([]);

    const e = await employerAnalytics(admin, range, {});
    expect(e.employers).toMatchObject([{ name: "Nimbus Labs", applications: 1, interviewed: 0, offered: 1, accepted: 1 }]);
    expect(e.employers[0]!.jobs).toBe((await analyticsReport(admin, range, {})).employers.jobs);
    expect(e.offerStatus).toEqual([{ name: "Accepted", value: 1 }]);
    expect((await employerAnalytics(admin, range, { industry: "Banking" })).employers).toEqual([]);

    expect(await funnelAnalytics(admin, range, {})).toMatchObject({ sources: [{ name: "Direct", value: 1 }], stages: [{ name: "Selected", value: 1 }] });
    for (const f of [studentAnalytics, employerAnalytics, funnelAnalytics]) await expect(f(college, range, {})).rejects.toThrow();
  });
});

describe("approvals", () => {
  it("asks two different admins when the four-eyes rule is on", async () => {
    const waiting = await makeCompany(admin, "Two Eyes", "hr@two.test", false);
    await updateSetting(admin, "fourEyesApproval", true);
    const id = waiting.org!.id, status = async () => (await db.organization.findUniqueOrThrow({ where: { id } })).status;
    expect(await setOrgStatus(admin, id, "VERIFIED")).toBe("first");
    expect(await status()).toBe("PENDING");
    await expect(setOrgStatus(admin, id, "VERIFIED")).rejects.toThrow(/Another admin/);
    expect(await setOrgStatus(ops, id, "VERIFIED")).toBe("done");
    expect(await status()).toBe("VERIFIED");
    await updateSetting(admin, "fourEyesApproval", false);
    const solo = await makeCompany(admin, "One Eye", "hr@one.test", false);
    expect(await setOrgStatus(ops, solo.org!.id, "VERIFIED")).toBe("done");
  });
});

describe("communications", () => {
  it("uses the admin's wording, and refuses placeholders it can't fill", async () => {
    expect(await noticeText("verified", { organization: "Nimbus" })).toEqual({ title: "Nimbus has been verified", body: "You now have full access to Talentsphere." });
    await updateSetting(admin, "noticeVerifiedTitle", "Welcome, {organization}!");
    expect((await noticeText("verified", { organization: "Nimbus" })).title).toBe("Welcome, Nimbus!");
    await expect(updateSetting(admin, "noticeVerifiedTitle", "Hi {student}")).rejects.toThrow(/\{student\}/);
    await expect(updateSetting(admin, "noticeVerifiedTitle", "  ")).rejects.toThrow();
  });

  it("sends an announcement to the chosen audience", async () => {
    await createPlatformAnnouncement(admin, { title: "Maintenance tonight", body: "Logixa is down from 2 to 3 am.", audience: "COMPANY" });
    const got = async (a: Actor) => db.notification.findFirst({ where: { userId: a.id, type: "announcement" } });
    expect((await got(company))?.link).toBe("/company");
    expect(await got(student)).toBeNull();
    await createPlatformAnnouncement(admin, { title: "Everyone", body: "A message for everyone here.", audience: "ALL" });
    expect((await got(student))?.link).toBe("/student");
    expect((await got(college))?.link).toBe("/college");
  });
});

describe("support", () => {
  it("queues tickets by topic and notices the ones nobody answered in time", async () => {
    const t = await createTicket(student, { subject: "Delete my data", body: "Please delete all of my data.", category: "DATA_REQUEST" });
    await expect(createTicket(student, { subject: "Hello there", body: "Some longer message", category: "NOPE" })).rejects.toThrow();
    const overdue = async () => db.supportTicket.count({ where: await overdueTicketsWhere() });
    expect(await overdue()).toBe(0);
    await db.supportTicket.update({ where: { id: t.id }, data: { createdAt: new Date(Date.now() - 3 * day) } });
    expect(await overdue()).toBe(1);
    await replyTicket(student, t.id, "Any news?"); // the student writing again isn't an answer
    expect(await overdue()).toBe(1);
    await replyTicket(ops, t.id, "We are on it.");
    expect(await overdue()).toBe(0);
    expect((await studentOverview(admin)).requests).toBe(1);
  });

  it("escalates urgent and late tickets, and assigns them to an active admin only", async () => {
    const before = await supportOverview(admin);
    const t = await createTicket(student, { subject: "Locked out", body: "I cannot get into my account.", category: "ACCOUNT" });
    expect(await supportOverview(admin)).toMatchObject({ recovery: before.recovery + 1, escalated: before.escalated });
    await updateTicket(admin, t.id, { priority: "URGENT" });
    expect((await supportOverview(admin)).escalated).toBe(before.escalated + 1);

    const owner = async () => (await db.supportTicket.findUniqueOrThrow({ where: { id: t.id } })).ownerId;
    await expect(updateTicket(student, t.id, { ownerId: ops.id })).rejects.toThrow();
    await expect(updateTicket(admin, t.id, { ownerId: student.id })).rejects.toThrow();
    await updateTicket(admin, t.id, { ownerId: ops.id });
    expect(await owner()).toBe(ops.id);
    expect(await db.notification.count({ where: { userId: ops.id, type: "ticket.assigned" } })).toBe(1);
    await updateTicket(admin, t.id, { status: "IN_PROGRESS" }); // leaves the owner alone
    expect(await owner()).toBe(ops.id);
    await updateTicket(admin, t.id, { ownerId: null });
    expect(await owner()).toBeNull();
    await db.supportTicket.delete({ where: { id: t.id } });
  });

  it("resets access: a new-password email, and signed out everywhere", async () => {
    await db.session.create({ data: { tokenHash: "x", userId: student.id, expiresAt: new Date(Date.now() + day) } });
    await expect(resetUserAccess(company, student.id)).rejects.toThrow();
    await expect(resetUserAccess(ops, admin.id)).rejects.toThrow();
    await resetUserAccess(ops, student.id);
    expect(await db.session.count({ where: { userId: student.id } })).toBe(0);
    expect(await db.emailOutbox.count({ where: { to: "priya@admin.test", subject: "Set a new Logixa password" } })).toBe(1);
  });
});

describe("AI controls", () => {
  it("is off without a key or when the admin switches it off, and counts requests and failures", async () => {
    const key = process.env.ANTHROPIC_API_KEY;
    const since = new Date(Date.now() - day);
    try {
      delete process.env.ANTHROPIC_API_KEY;
      expect(await aiResumeToolsOn()).toBe(false);
      process.env.ANTHROPIC_API_KEY = "test";
      expect(await recordAi("review", student.id, async () => "fine")).toBe("fine");
      await expect(recordAi("review", student.id, async () => { throw new Error("busy"); })).rejects.toThrow("busy");
      expect(await aiUsage(admin, since)).toEqual({ calls: 2, failures: 1 });
      await updateSetting(admin, "aiResumeTools", false);
      await expect(recordAi("review", student.id, async () => "no")).rejects.toThrow(/isn't switched on/);
      expect(await aiUsage(admin, since)).toEqual({ calls: 2, failures: 1 });
    } finally {
      if (key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = key;
    }
  });
});

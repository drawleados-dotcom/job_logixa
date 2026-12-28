import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { studentDashboard } from "@/lib/services/analytics";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { createJob, searchJobs, toggleSaveJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, priya: Actor, rahul: Actor;
const jobs: Record<string, string> = {}, apps: Record<string, string> = {};

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  priya = await makeStudent("Priya Sharma", "priya@student.test");
  rahul = await makeStudent("Rahul Verma", "rahul@student.test");
  const add = async (key: string, over: Record<string, unknown> = {}) => { jobs[key] = (await createJob(company, { ...jobInput({ title: "Software Engineer", ...over }), questions: [] }, { publish: true })).id; };
  for (const key of ["assessed", "rejected", "open"]) await add(key);
  await add("notEligible", { minCgpa: 9.9 });
  const resume = await addUploadedResume(priya, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
  for (const key of ["assessed", "rejected"]) apps[key] = (await applyToJob(priya, { jobId: jobs[key]!, resumeId: resume.id, answers: {} })).id;
  await moveStage(company, apps.assessed!, "ASSESSMENT");
  await moveStage(company, apps.rejected!, "INTERVIEW_1");
  await moveStage(company, apps.rejected!, "REJECTED");
});

describe("Student dashboard", () => {
  it("puts each application in the tracker steps it got to, and counts the same ones", async () => {
    const steps = async () => Object.fromEntries((await studentDashboard(priya)).applications.map((x) => [x.id, x.steps]));
    expect(await steps()).toEqual({ [apps.assessed!]: ["applied", "shortlisted"], [apps.rejected!]: ["applied"] });
    const before = await db.application.findUniqueOrThrow({ where: { id: apps.assessed! }, select: { stage: true } });
    try {
      await db.application.update({ where: { id: apps.assessed! }, data: { stage: "OFFER_RELEASED" } });
      expect((await steps())[apps.assessed!]).toEqual(["applied", "shortlisted", "interviews", "offers"]);
      expect(await studentDashboard(priya)).toMatchObject({ total: 2, shortlisted: 1, interviewed: 1, offered: 1 });
    } finally {
      await db.application.update({ where: { id: apps.assessed! }, data: before });
    }
  });

  it("shows only jobs the student is eligible for, the same as Find Jobs", async () => {
    const d = await studentDashboard(priya);
    expect(d.jobs.items.map((j) => j.id)).toEqual([jobs.open]);
    expect(d.jobs.total).toBe((await searchJobs(priya, { view: "recommended" })).total);
    expect(d.eligible.items.map((j) => j.id)).toEqual([jobs.open]);
  });

  it("recommends internships, and lists what closes within two weeks, the first to close first", async () => {
    const intern = async (days: number, over: object = {}) => {
      const { id } = await createJob(company, { ...jobInput({ title: "Software Engineer Intern", employmentType: "INTERNSHIP", salaryMin: undefined, salaryMax: undefined, stipend: 20000, durationMonths: 6, ...over }), questions: [] }, { publish: true });
      await db.job.update({ where: { id }, data: { deadline: new Date(Date.now() + days * 86400_000) } });
      return id;
    };
    const made = [await intern(9), await intern(2), await intern(30), await intern(3, { minCgpa: 9.9 }), await intern(-1)];
    const closingJob = await intern(5, { title: "Software Engineer", employmentType: "FULL_TIME", stipend: undefined, durationMonths: undefined });
    made.push(closingJob);
    try {
      const d = await studentDashboard(priya);
      expect(d.closingSoon.items.map((j) => j.id)).toEqual([made[1], closingJob, made[0]]);
      expect(d.internships.items.map((j) => j.id).sort()).toEqual([made[0], made[1], made[2]].sort());
    } finally {
      await db.job.deleteMany({ where: { id: { in: made } } });
    }
  });

  it("lists the college's drives still to come, the next one first, for verified students only", async () => {
    const college = await db.organization.create({ data: { type: "COLLEGE", name: "Drive College", slug: "drive-college", status: "VERIFIED" } });
    const drive = (title: string, days: number, status: "PUBLISHED" | "ONGOING" | "COMPLETED" | "DRAFT") => db.placementDrive.create({ data: { collegeId: college.id, title, driveDate: new Date(Date.now() + days * 86400_000), status } });
    await Promise.all([drive("Later", 20, "PUBLISHED"), drive("Next", 3, "PUBLISHED"), drive("Running", -2, "ONGOING"), drive("Past", -9, "PUBLISHED"), drive("Done", 1, "COMPLETED"), drive("Draft", 5, "DRAFT")]);
    await db.studentProfile.update({ where: { userId: rahul.id }, data: { collegeId: college.id, collegeLinkStatus: "PENDING" } });
    expect(await studentDashboard(rahul)).toMatchObject({ drives: [], collegeVerified: false });
    await db.studentProfile.update({ where: { userId: rahul.id }, data: { collegeLinkStatus: "VERIFIED" } });
    const d = await studentDashboard(rahul);
    expect(d.drives.map((x) => x.title)).toEqual(["Running", "Next", "Later"]);
    expect(d.collegeVerified).toBe(true);
  });

  it("lists applications waiting on an assessment", async () => {
    const d = await studentDashboard(priya);
    expect(d.assessments.map((a) => a.id)).toEqual([apps.assessed]);
    expect(d.active).toBe(1);
  });

  it("collects certificates, achievements and badges", async () => {
    const studentId = rahul.studentId!;
    const college = await db.organization.create({ data: { type: "COLLEGE", name: "City College", slug: "city-college", status: "VERIFIED" } });
    await db.studentProfile.update({ where: { id: studentId }, data: { collegeId: college.id, collegeLinkStatus: "VERIFIED" } });
    expect(await studentDashboard(rahul)).toMatchObject({ certificates: [], achievements: [], badges: [{ title: "College verified", note: "City College" }] });
    await db.certification.createMany({ data: [{ studentId, name: "Old", issuedOn: new Date("2024-01-01") }, { studentId, name: "New", issuer: "Amazon", issuedOn: new Date("2026-01-01") }] });
    await db.achievement.create({ data: { studentId, title: "Hackathon winner" } });
    await db.internshipPlacement.create({ data: { studentId, title: "Web Intern", companyName: "Nimbus Labs", status: "COMPLETED", startDate: new Date("2026-05-01"), endDate: new Date("2026-07-01") } });
    const d = await studentDashboard(rahul);
    expect(d.certificates.map((c) => c.title)).toEqual(["New", "Old"]);
    expect(d.achievements.map((a) => a.title)).toEqual(["Hackathon winner"]);
    expect(d.badges.map((b) => b.title)).toEqual(["Internship completed", "College verified"]);
  });

  it("the pie counts each application once, where it is now", async () => {
    const d = await studentDashboard(priya);
    expect(d.split).toEqual({ review: 0, shortlisted: 0, assessment: 1, interview: 0, interviewed: 0, selected: 0, rejected: 1, withdrawn: 0 });
    expect(Object.values(d.split).reduce((a, b) => a + b)).toBe(d.total);
  });

  it("shows the three latest things in Recent Activity, a college announcement among them", async () => {
    await db.notification.createMany({ data: ["a", "b", "c"].map((title) => ({ userId: priya.id, type: "test", title })) });
    await db.notification.create({ data: { userId: priya.id, type: "announcement", title: "City College: Drive briefing" } });
    const d = await studentDashboard(priya);
    expect(d.recent).toHaveLength(3);
    expect(d.recent.map((n) => n.title)).toContain("City College: Drive briefing");
  });

  it("greets as a first visit until the next sign-in, or for 12 hours after the first one", async () => {
    const signIn = (action: string, hoursAgo: number) => db.auditLog.create({ data: { actorId: rahul.id, action, entityType: "User", entityId: rahul.id, createdAt: new Date(Date.now() - hoursAgo * 3600_000) } });
    const firstVisit = async () => (await studentDashboard(rahul)).firstVisit;
    await db.auditLog.deleteMany({ where: { actorId: rahul.id } });
    await signIn("user.login", 1);
    expect(await firstVisit()).toBe(true);
    await signIn("user.login", 0); // signed in again
    expect(await firstVisit()).toBe(false);
    await db.auditLog.deleteMany({ where: { actorId: rahul.id } });
    await signIn("user.invite_accepted", 11); // came through a college's invite
    expect(await firstVisit()).toBe(true);
    await db.auditLog.deleteMany({ where: { actorId: rahul.id } });
    await signIn("user.login", 13); // still signed in the next day
    expect(await firstVisit()).toBe(false);
  });

  it("never shows another student's data", async () => {
    await toggleSaveJob(priya, jobs.open!);
    const d = await studentDashboard(rahul);
    expect({ total: d.total, saved: d.saved.total, resumes: d.resumes.length, interviews: d.upcomingInterviews.length }).toEqual({ total: 0, saved: 0, resumes: 0, interviews: 0 });
    await expect(studentDashboard(company)).rejects.toThrow();
  });
});

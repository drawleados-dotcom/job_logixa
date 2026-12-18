import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob, updateJob, setJobStatus } from "@/lib/services/jobs";
import { applyToJob, getCandidate, listPipeline, moveStage, withdrawApplication, addCandidateNote } from "@/lib/services/applications";
import { addUploadedResume, deleteResume } from "@/lib/services/student";
import { getCollegeStudent, updateCollegeStudent, addCollegeStudent } from "@/lib/services/college";
import { setOrgStatus } from "@/lib/services/admin";
import { companyDashboard, studentDashboard, recruitmentAnalytics, parseRange } from "@/lib/services/analytics";
import { verifyLocalSignature, signLocal } from "@/lib/storage";
import { getPublicPortfolio } from "@/lib/services/student";
import { actor, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, companyA: Actor, companyB: Actor, collegeA: Actor, collegeB: Actor, s1: Actor, s2: Actor;
let appId: string, jobId: string, resumeId: string;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  companyA = await makeCompany(admin, "Alpha Inc", "hr@alpha.test");
  companyB = await makeCompany(admin, "Beta Inc", "hr@beta.test");
  collegeA = await makeCollege(admin, "College A", "tpo@a.test");
  collegeB = await makeCollege(admin, "College B", "tpo@b.test");
  s1 = await makeStudent("Student One", "one@s.test");
  s2 = await makeStudent("Student Two", "two@s.test", { preferredRoles: "Software Engineer, Data Analyst", skills: "React, TypeScript, SQL" });
  jobId = (await createJob(companyA, jobInput({ questions: [] }), { publish: true })).id;
  resumeId = (await addUploadedResume(s1, { key: "resumes/one.pdf", contentType: "application/pdf", size: 1, name: "one.pdf" })).id;
  appId = (await applyToJob(s1, { jobId, resumeId, answers: {} })).id;
});

describe("14. Unauthorized cross-tenant access is rejected", () => {
  it("company B cannot read or modify company A's candidates or jobs", async () => {
    await expect(getCandidate(companyB, appId)).rejects.toThrow(/not found/i);
    await expect(moveStage(companyB, appId, "SCREENING")).rejects.toThrow(/not found/i);
    await expect(addCandidateNote(companyB, appId, "sneaky")).rejects.toThrow(/not found/i);
    await expect(updateJob(companyB, jobId, jobInput())).rejects.toThrow(/not found/i);
    await expect(setJobStatus(companyB, jobId, "CLOSED")).rejects.toThrow(/not found/i);
    expect((await listPipeline(companyB, {})).total).toBe(0);
  });

  it("students cannot act on other students' data or use company/college APIs", async () => {
    await expect(withdrawApplication(s2, appId)).rejects.toThrow(/not found/i);
    await expect(deleteResume(s2, resumeId)).rejects.toThrow(/not found/i);
    await expect(getCandidate(s1, appId)).rejects.toThrow(/Company account required/);
    await expect(listPipeline(collegeA, {})).rejects.toThrow(/Company account required/);
  });

  it("college B cannot see or edit college A's students", async () => {
    const r = await addCollegeStudent(collegeA, { name: "Campus Kid", email: "kid@a.test", sendInvite: false });
    const sp = await db.studentProfile.findUniqueOrThrow({ where: { userId: r.userId } });
    await expect(getCollegeStudent(collegeB, sp.id)).rejects.toThrow(/not found/i);
    await expect(updateCollegeStudent(collegeB, sp.id, { placementEligible: false, placementStatus: "UNPLACED" })).rejects.toThrow(/not found/i);
    // A college cannot take over a student already verified elsewhere
    await expect(addCollegeStudent(collegeB, { name: "Campus Kid", email: "kid@a.test", sendInvite: false })).rejects.toThrow(/verified at another college/);
  });

  it("college sees resumes only with student consent", async () => {
    await db.studentProfile.update({ where: { id: s1.studentId! }, data: { collegeId: collegeA.org!.id, collegeLinkStatus: "VERIFIED", shareWithCollege: false } });
    expect((await getCollegeStudent(collegeA, s1.studentId!)).student.resumes).toHaveLength(0);
    await db.studentProfile.update({ where: { id: s1.studentId! }, data: { shareWithCollege: true } });
    expect((await getCollegeStudent(collegeA, s1.studentId!)).student.resumes).toHaveLength(1);
  });

  it("suspended organizations lose access and their jobs leave the marketplace", async () => {
    await expect(setOrgStatus(admin, companyA.org!.id, "SUSPENDED")).rejects.toThrow(/reason is required/);
    await setOrgStatus(admin, companyA.org!.id, "SUSPENDED", "Policy violation");
    const suspended = await actor(companyA.id);
    await expect(moveStage(suspended, appId, "SCREENING")).rejects.toThrow(/suspended/);
    expect((await db.job.findUniqueOrThrow({ where: { id: jobId } })).status).toBe("PAUSED");
    await expect(setOrgStatus(companyA, companyB.org!.id, "SUSPENDED", "x")).rejects.toThrow(/Admin access required/);
    await setOrgStatus(admin, companyA.org!.id, "VERIFIED");
    companyA = await actor(companyA.id);
  });

  it("signed file URLs expire and can't be tampered with; portfolios are private until published", async () => {
    const exp = Math.floor(Date.now() / 1000) + 60;
    const sig = signLocal("resumes/one.pdf", exp);
    expect(verifyLocalSignature("resumes/one.pdf", exp, sig)).toBe(true);
    expect(verifyLocalSignature("resumes/two.pdf", exp, sig)).toBe(false);
    expect(verifyLocalSignature("resumes/one.pdf", exp + 1, sig)).toBe(false);
    expect(verifyLocalSignature("resumes/one.pdf", Math.floor(Date.now() / 1000) - 10, signLocal("resumes/one.pdf", Math.floor(Date.now() / 1000) - 10))).toBe(false);
    const p = await db.studentProfile.findUniqueOrThrow({ where: { id: s1.studentId! } });
    expect(await getPublicPortfolio(p.portfolioSlug!)).toBeNull();
  });
});

describe("15. Dashboard analytics match database records", () => {
  it("company, student and recruitment analytics are computed from real rows", async () => {
    const job2 = await createJob(companyA, jobInput({ title: "Data Analyst", questions: [] }), { publish: true });
    const r2 = await addUploadedResume(s2, { key: "resumes/two.pdf", contentType: "application/pdf", size: 1, name: "two.pdf" });
    const a2 = await applyToJob(s2, { jobId: job2.id, resumeId: r2.id, answers: {} });
    await moveStage(companyA, a2.id, "SCREENING");
    await moveStage(companyA, a2.id, "SHORTLISTED");
    await moveStage(companyA, appId, "REJECTED");

    const dash = await companyDashboard(companyA);
    const orgId = companyA.org!.id;
    expect(dash.total).toBe(await db.application.count({ where: { job: { orgId } } }));
    expect(dash.activeJobs).toBe(await db.job.count({ where: { orgId, status: "PUBLISHED", OR: [{ deadline: null }, { deadline: { gte: new Date() } }] } }));
    expect(dash.shortlisted).toBe(await db.application.count({ where: { job: { orgId }, stage: "SHORTLISTED" } }));
    expect(dash.newApps).toBe(0);
    expect(dash.offersSent).toBe(0);

    const ra = await recruitmentAnalytics(companyA, { range: parseRange({}) });
    expect(ra.funnel.applied).toBe(2);
    expect(ra.funnel.screening).toBe(1);
    expect(ra.funnel.shortlisted).toBe(1);
    expect(ra.rates.shortlisting).toBe(50);

    const sd = await studentDashboard(s2);
    expect(sd.total).toBe(await db.application.count({ where: { studentId: s2.studentId! } }));
    expect(sd.shortlisted).toBe(1);
    const sd1 = await studentDashboard(s1);
    expect(sd1.active).toBe(0); // rejected
  });
});

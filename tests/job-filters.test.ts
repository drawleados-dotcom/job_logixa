import { beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { createJob, searchJobs } from "@/lib/services/jobs";
import { suggestKeywords, suggestLocations } from "@/lib/services/job-suggest";
import { searchPublicJobs } from "@/lib/services/public-jobs";
import { applyToJob, moveStage, withdrawApplication } from "@/lib/services/applications";
import { addUploadedResume } from "@/lib/services/student";
import { db } from "@/lib/db";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let student: Actor;
let company: Actor;
const ids: Record<string, string> = {};

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  student = await makeStudent("Priya Sharma", "priya@student.test");
  const jobs = {
    yearly: jobInput({ title: "Frontend Engineer", location: "Bengaluru, Karnataka", salaryMin: 600000, salaryMax: 1200000 }),
    // ₹40,000–50,000 a month = ₹4.8–6 lakh a year
    monthly: jobInput({ title: "Support Engineer", location: "Chennai", workMode: "ONSITE", salaryMin: 40000, salaryMax: 50000, salaryPeriod: "MONTH" }),
    low: jobInput({ title: "Data Entry Operator", location: "Chennai", workMode: "ONSITE", experienceMin: 3, salaryMin: 250000, salaryMax: 300000 }),
    // ₹30,000 a month = ₹3.6 lakh a year
    intern: jobInput({ title: "Frontend Intern", location: "Pune", workMode: "REMOTE", employmentType: "INTERNSHIP", salaryMin: undefined, salaryMax: undefined, stipend: 30000, durationMonths: 6 }),
    undisclosed: jobInput({ title: "Sales Executive", location: "Bengaluru", salaryMin: undefined, salaryMax: undefined }),
    remoteText: jobInput({ title: "Web Developer", location: "Remote", workMode: "REMOTE", salaryMin: undefined, salaryMax: undefined }),
    hybrid: jobInput({ title: "Backend Engineer", location: "Hyderabad", workMode: "HYBRID", experienceMin: 0, salaryMin: undefined, salaryMax: undefined }),
  };
  for (const [k, v] of Object.entries(jobs)) ids[k] = (await createJob(company, { ...v, questions: [] }, { publish: true })).id;
});

const listed = async (params: Record<string, unknown>) => (await searchJobs(student, { view: "all", ...params })).items.map((j) => j.id).sort();
const only = (...keys: string[]) => keys.map((k) => ids[k]!).sort();

describe("Find Jobs filters", () => {
  it("Recommended and Eligible list only jobs the student is eligible for; a search shows them all", async () => {
    // Fits the student's preferences (Software Engineer, React) but needs a CGPA of 9; the student has 8.2.
    const senior = (await createJob(company, { ...jobInput({ title: "Senior Software Engineer", skills: ["React", "TypeScript"], minCgpa: 9 }), questions: [] }, { publish: true })).id;
    try {
      for (const view of ["recommended", "eligible"]) {
        const res = await searchJobs(student, { view });
        expect(res.items.map((j) => j.id)).not.toContain(senior);
        expect(res.items.every((j) => j.eligibility.eligible)).toBe(true);
        expect(res.total).toBe(res.items.length);
      }
      // Open jobs (the "all" view) lists it too, and counts it.
      const open = await searchJobs(student, { view: "all" });
      expect(open.items.map((j) => j.id)).toContain(senior);
      expect(open.counts.all).toBe(open.total);
      // Searching (a keyword search uses the "all" view) shows it, marked not eligible.
      const searched = (await searchJobs(student, { view: "all", q: "Senior Software" })).items;
      expect(searched.map((j) => j.id)).toEqual([senior]);
      expect(searched[0]!.eligibility).toEqual({ eligible: false, reasons: ["Minimum CGPA 9"], brief: ["Min CGPA 9"] });
      // Only the CGPA is in the way here; there, the role is one the student doesn't want.
      expect(searched[0]!.mismatch).toBe(false);
      expect(open.items.find((j) => j.id === ids.undisclosed)).toMatchObject({ mismatch: true, eligibility: { eligible: false } });
    } finally {
      await db.job.delete({ where: { id: senior } });
    }
  });

  it("filters on yearly pay, counting monthly salaries and internship stipends a year's worth", async () => {
    expect(await listed({ salaryMin: "500000" })).toEqual(only("yearly", "monthly"));
    expect(await listed({ salaryMin: "300000" })).toEqual(only("yearly", "monthly", "low", "intern"));
    expect(await listed({ salaryMin: "1300000" })).toEqual([]);
  });

  it("filters internships on their monthly stipend", async () => {
    expect(await listed({ type: "INTERNSHIP", stipendMin: "25000" })).toEqual(only("intern"));
    expect(await listed({ type: "INTERNSHIP", stipendMin: "35000" })).toEqual([]);
  });

  it("lists only jobs on Explore jobs and only internships on Internships, in every tab's count", async () => {
    expect(await listed({ kind: "internships" })).toEqual(only("intern"));
    expect(await listed({ kind: "jobs" })).toEqual(only("yearly", "monthly", "low", "undisclosed", "remoteText", "hybrid"));
    // The same words and place find the job on one page and the internship on the other
    expect(await listed({ kind: "jobs", q: "Frontend" })).toEqual(only("yearly"));
    expect(await listed({ kind: "internships", q: "Frontend" })).toEqual(only("intern"));
    expect(await listed({ kind: "jobs", location: "Remote" })).toEqual(only("remoteText"));
    expect((await searchJobs(student, { kind: "internships", view: "applied" })).counts.all).toBe(1);
  });

  it("suggests only what the page's own kind has", async () => {
    const labels = async (list: Promise<{ label: string }[]>) => (await list).map((s) => s.label);
    expect(await labels(suggestKeywords("", 8, "internships"))).toEqual(["Frontend Intern"]);
    expect(await labels(suggestKeywords("front", 8, "internships"))).toEqual(["Frontend Intern"]);
    expect(await labels(suggestKeywords("front", 8, "jobs"))).toEqual(["Frontend Engineer"]);
    expect(await labels(suggestKeywords("sales", 8, "internships"))).toEqual([]);
    expect(await labels(suggestLocations("", 8, "internships"))).toEqual(["Remote"]);
    expect(await labels(suggestLocations("chen", 8, "internships"))).toEqual([]);
    expect(await labels(suggestLocations("chen", 8, "jobs"))).toEqual(["Chennai"]);
  });

  it("filters on location, with Remote meaning remote jobs", async () => {
    expect(await listed({ location: "chennai" })).toEqual(only("monthly", "low"));
    expect(await listed({ location: "Bengaluru" })).toEqual(only("yearly", "undisclosed"));
    expect(await listed({ location: "Remote" })).toEqual(only("intern", "remoteText"));
  });

  it("filters on work mode, job type and years of experience", async () => {
    expect(await listed({ mode: "HYBRID" })).toEqual(only("yearly", "undisclosed", "hybrid"));
    expect(await listed({ mode: "ONSITE", location: "Chennai" })).toEqual(only("monthly", "low"));
    expect(await listed({ type: "INTERNSHIP" })).toEqual(only("intern"));
    // Only the data entry role asks for experience (3 years)
    expect(await listed({ experience: "0" })).not.toContain(ids.low);
    expect(await listed({ experience: "3" })).toContain(ids.low);
  });

  it("combines location and salary, also on the recommended list", async () => {
    expect(await listed({ location: "Chennai", salaryMin: "500000" })).toEqual(only("monthly"));
    // Onboarding skills (React, TypeScript, SQL) recommend the React jobs; the filters narrow those.
    const recommended = await searchJobs(student, { view: "recommended", location: "Bengaluru", salaryMin: "500000" });
    expect(recommended.view).toBe("recommended");
    expect(recommended.items.map((j) => j.id)).toEqual([ids.yearly]);
  });

  it("moves applied jobs to Applied jobs and withdrawn ones to Withdrawn jobs", async () => {
    const resume = await addUploadedResume(student, { key: "resumes/test/priya.pdf", contentType: "application/pdf", size: 1234, name: "priya.pdf" });
    const kept = await applyToJob(student, { jobId: ids.hybrid!, resumeId: resume.id, answers: {} });
    const dropped = await applyToJob(student, { jobId: ids.remoteText!, resumeId: resume.id, answers: {} });
    await withdrawApplication(student, dropped.id);

    const all = await listed({});
    expect(all).not.toContain(ids.hybrid);
    expect(all).not.toContain(ids.remoteText);
    const applied = await searchJobs(student, { view: "applied" });
    expect(applied).toMatchObject({ view: "applied", total: 1 });
    expect(applied.items.map((j) => [j.id, j.application?.id, j.application?.stage])).toEqual([[ids.hybrid, kept.id, "NEW"]]);
    const withdrawn = await searchJobs(student, { view: "withdrawn" });
    expect(withdrawn.items.map((j) => [j.id, j.application?.stage])).toEqual([[ids.remoteText, "WITHDRAWN"]]);
    // Each tab's count is the number of jobs it lists, whichever tab is open
    const recommended = await searchJobs(student, { view: "recommended" });
    const eligible = await searchJobs(student, { view: "eligible" });
    const counts = { recommended: recommended.total, eligible: eligible.total, all: all.length, applied: 1, rejected: 0, withdrawn: 1 };
    expect([recommended.counts, applied.counts, withdrawn.counts]).toEqual([counts, counts, counts]);
    const hybrid = await searchJobs(student, { view: "recommended", mode: "HYBRID" });
    expect(hybrid.counts).toEqual({ recommended: hybrid.total, eligible: (await searchJobs(student, { view: "eligible", mode: "HYBRID" })).total, all: (await listed({ mode: "HYBRID" })).length, applied: 1, rejected: 0, withdrawn: 0 });
    // The filters apply to these lists too
    expect((await searchJobs(student, { view: "withdrawn", mode: "HYBRID" })).total).toBe(0);
    // Once the employer rejects it, it moves from Applied to Rejected
    await moveStage(company, kept.id, "REJECTED");
    const rejected = await searchJobs(student, { view: "rejected" });
    expect(rejected.items.map((j) => [j.id, j.application?.stage])).toEqual([[ids.hybrid, "REJECTED"]]);
    expect(rejected.counts).toEqual({ ...counts, applied: 0, rejected: 1 });
    expect((await searchJobs(student, { view: "applied" })).total).toBe(0);
  });

  it("uses the same location and salary rules on the public job board", async () => {
    expect((await searchPublicJobs({ location: "remote" })).items.map((j) => j.id).sort()).toEqual(only("intern", "remoteText"));
    expect((await searchPublicJobs({ salaryMin: "500000" })).items.map((j) => j.id).sort()).toEqual(only("yearly", "monthly"));
  });
});

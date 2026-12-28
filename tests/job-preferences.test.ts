import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { applyToJob } from "@/lib/services/applications";
import { createJob, getJobForStudent, getJobPreferences, jobEligibility, openJobLocations, searchJobs } from "@/lib/services/jobs";
import { matchPoints, preferenceMatch, roleMatches } from "@/lib/services/job-match";
import { addUploadedResume, updatePreferences } from "@/lib/services/student";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, student: Actor;
const ids: Record<string, string> = {};

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  // Onboarding skills: React, TypeScript, SQL
  student = await makeStudent("Priya Sharma", "priya@student.test");
  const jobs = {
    frontend: jobInput({ title: "Frontend Engineer", location: "Bengaluru, Karnataka", skills: "React, TypeScript", salaryMin: 600000, salaryMax: 1200000 }),
    analyst: jobInput({ title: "Data Analyst", location: "Chennai", workMode: "ONSITE", skills: "SQL, Excel", salaryMin: 300000, salaryMax: 400000 }),
    intern: jobInput({ title: "Frontend Intern", location: "Pune", workMode: "REMOTE", employmentType: "INTERNSHIP", skills: "React", salaryMin: undefined, salaryMax: undefined, stipend: 20000, durationMonths: 6 }),
    senior: jobInput({ title: "Senior Frontend Engineer", location: "Bengaluru", skills: "React", experienceMin: 5 }),
    unrelated: jobInput({ title: "Sales Executive", location: "Bengaluru", skills: "Negotiation" }),
  };
  for (const [k, v] of Object.entries(jobs)) ids[k] = (await createJob(company, { ...v, questions: [] }, { publish: true })).id;
});

const listed = async (params: Record<string, unknown>) => (await searchJobs(student, params)).items.map((j) => j.id);

describe("Job Preferences", () => {
  it("saves the preferences, keeping skill proficiency and using the spelling jobs use", async () => {
    await db.studentProfile.update({ where: { userId: student.id }, data: { skillDetails: { set: [{ name: "React", level: "EXPERT", category: "TECHNICAL" }] } } });
    await updatePreferences(student, {
      preferredRoles: ["Frontend Engineer"], preferredLocations: ["Bengaluru"], skills: ["React", "typescript", "excel"],
      totalExperienceYears: "1", expectedSalaryMin: "500000", expectedSalaryMax: "1500000", preferredWorkModes: [], preferredJobTypes: ["FULL_TIME"],
    });
    const p = await db.studentProfile.findUniqueOrThrow({ where: { userId: student.id } });
    expect(p.skills).toEqual(["React", "TypeScript", "Excel"]);
    expect(p.skillDetails.find((s) => s.name === "React")?.level).toBe("EXPERT");
    expect(p).toMatchObject({ preferredJobTypes: ["FULL_TIME"], expectedSalaryMin: 500000, totalExperienceYears: 1 });
  });

  it("Eligible lists every job the student is eligible for, and only those, best match first", async () => {
    const res = await searchJobs(student, { view: "eligible" });
    expect(res.view).toBe("eligible");
    // The internship isn't the preferred job type, so it ranks lower. analyst and sales: another role; senior: 5 years
    expect(res.items.map((j) => j.id)).toEqual([ids.frontend, ids.intern]);
    expect(res.items.every((j) => j.eligibility.eligible && j.match!.percent > 50)).toBe(true);
    expect(res.items[0]!.match).toMatchObject({ percent: 100, matched: ["Frontend Engineer", "React", "TypeScript", "Bengaluru"] });
    expect((await getJobPreferences(student)).matching).toBe(2);
  });

  it("ranks the Jobs page's recommendations by the match rate it shows", async () => {
    const rates = (await searchJobs(student, { view: "recommended" }, { rankByMatch: true })).items.map((j) => j.match!.percent);
    expect(rates.length).toBeGreaterThan(1);
    expect(rates).toEqual([...rates].sort((a, b) => b - a));
  });

  it("lists the places open jobs are in, Remote first, and what of a job's skills the student has", async () => {
    expect(await openJobLocations(student)).toEqual(["Remote", "Bengaluru", "Chennai", "Karnataka", "Pune"]);
    expect((await getJobForStudent(student, ids.analyst!)).skillsMatch).toEqual({ percent: 50, matched: ["Excel"] });
  });

  it("shows every job on All jobs, still with a match score", async () => {
    const res = await searchJobs(student, {});
    expect(res.view).toBe("all");
    expect(res.items.map((j) => j.id)).toEqual(expect.arrayContaining(Object.values(ids)));
    expect(res.items.find((j) => j.id === ids.unrelated)!.match!.percent).toBeLessThan(50);
    // "Best match" on all jobs: the senior role fits on everything but experience, so the student
    // is not eligible for it and it drops below the jobs they are eligible for.
    expect((await listed({ sort: "match" })).slice(0, 3)).toEqual([ids.frontend, ids.intern, ids.senior]);
    // Newest first, but still the two eligible jobs before the others
    expect((await listed({})).slice(0, 2).sort()).toEqual([ids.frontend, ids.intern].sort());
  });

  it("widens the recommendations when preferences are cleared", async () => {
    await updatePreferences(student, { preferredRoles: [], preferredLocations: ["Remote"], skills: ["React"], expectedSalaryMin: "", preferredWorkModes: [], preferredJobTypes: [] });
    const p = await db.studentProfile.findUniqueOrThrow({ where: { userId: student.id } });
    expect(p.expectedSalaryMin).toBeNull();
    expect(p.totalExperienceYears).toBe(0);
    // "Remote" as a location means remote jobs
    expect(await listed({ view: "recommended" })).toEqual([ids.intern]);
  });

  it("falls back to all jobs when there is nothing to recommend on", async () => {
    await updatePreferences(student, { preferredRoles: [], preferredLocations: [], skills: [], preferredWorkModes: [], preferredJobTypes: [] });
    const res = await searchJobs(student, { view: "recommended" });
    expect(res).toMatchObject({ view: "all", hasPreferences: false });
    expect(res.items.every((j) => j.match === null)).toBe(true);
  });

  it("scores only what both sides state", () => {
    const job: Parameters<typeof preferenceMatch>[0] = { title: "Data Analyst", skills: [], location: "Chennai", workMode: "ONSITE", employmentType: "FULL_TIME", experienceMin: 0, experienceMax: 2, salaryMin: null, salaryMax: null, salaryPeriod: "YEAR" };
    const none: Parameters<typeof preferenceMatch>[1] = { preferredRoles: [], preferredLocations: [], skills: [], totalExperienceYears: 0, expectedSalaryMin: null, preferredWorkModes: [], preferredJobTypes: [] };
    // The job lists no skills and no salary, so those preferences don't count either way.
    expect(preferenceMatch(job, { ...none, skills: ["SQL"], expectedSalaryMin: 500000 })).toEqual(preferenceMatch(job, none));
    // role 3 of 3, location 0 of 2, experience 1 of 1
    expect(preferenceMatch(job, { ...none, preferredRoles: ["analyst"], preferredLocations: ["Pune"] })).toEqual({
      percent: 67, matched: ["analyst"],
      // One row per criterion on the job page's match breakdown
      parts: [{ label: "Role", percent: 100 }, { label: "Location", percent: 0 }, { label: "Experience", percent: 100 }],
    });
    expect(preferenceMatch(job, { ...none, totalExperienceYears: 3 }).percent).toBe(0);
  });

  it("splits the match into points that add up to its rate", () => {
    // role 3 of 3, skills half of 3, location 0 of 2, experience 1 of 1: 5.5 of 9
    const points = matchPoints({ percent: 61, parts: [{ label: "Role", percent: 100 }, { label: "Skills", percent: 50 }, { label: "Location", percent: 0 }, { label: "Experience", percent: 100 }] });
    const sum = (k: "earned" | "lost" | "max") => points.reduce((n, p) => n + p[k], 0);
    expect([sum("earned"), sum("lost"), sum("max")]).toEqual([61, 39, 100]);
    expect(points.map((p) => [p.label, p.lost > 0])).toEqual([["Role", false], ["Skills", true], ["Location", true], ["Experience", false]]);
    expect(points[2]!.earned).toBe(0);
  });
});

describe("Eligibility from role and match rate", () => {
  const job = (over: object = {}) => ({
    title: "MERN Stack Developer", skills: ["JavaScript", "React.js", "Node.js", "Express.js", "MongoDB", "HTML"], location: "chennai", workMode: "ONSITE", employmentType: "FULL_TIME",
    experienceMin: 0, experienceMax: null, salaryMin: 200000, salaryMax: 300000, salaryPeriod: "YEAR", minCgpa: null, graduationYears: [], eligibleDepartments: [], maxBacklogs: null, eligibleDegrees: [], ...over,
  }) as Parameters<typeof jobEligibility>[0];
  const me = (over: object = {}) => ({
    preferredRoles: ["MERN stack"], preferredLocations: ["Chennai"], skills: ["MongoDB", "HTML"], totalExperienceYears: 0, expectedSalaryMin: null, preferredWorkModes: [], preferredJobTypes: [],
    cgpa: 8, graduationYear: 2026, activeBacklogs: 0, departmentId: null, collegeId: null, collegeLinkStatus: "NONE", placementEligible: true, degree: "B.E.", branch: null, ...over,
  }) as unknown as Parameters<typeof jobEligibility>[1];

  it("needs the role and a match rate above 50%", () => {
    expect(jobEligibility(job(), me())).toMatchObject({ eligible: true, reasons: [] });
    // Another role comes first, then what's missing
    expect(jobEligibility(job({ title: "Software Tester", skills: ["Manual Testing", "Test Cases", "SDLC"] }), me()).brief).toEqual(["Role mismatch", "Missing skills: Manual Testing, Test Cases +1"]);
    // The role alone blocks, however good the rest is
    expect(jobEligibility(job({ title: "Data Analyst", skills: ["HTML", "MongoDB"] }), me())).toMatchObject({ eligible: false, brief: ["Role mismatch"] });
    // The right role, but none of the skills and another city
    expect(jobEligibility(job({ skills: ["Go", "Rust"], location: "Pune" }), me())).toMatchObject({ eligible: false, brief: ["Missing skills: Go, Rust"] });
    // Role first, then the employer's rules
    expect(jobEligibility(job({ title: "Data Analyst", skills: ["HTML"], minCgpa: 9 }), me()).brief).toEqual(["Role mismatch", "Min CGPA 9"]);
    // Nothing said about roles or skills: only the employer's rules count
    expect(jobEligibility(job({ location: "Pune" }), me({ preferredRoles: [], skills: [] })).eligible).toBe(true);
  });

  it("exactly 50% is not enough", () => {
    // role 3 of 3, skills 0 of 3, location 0 of 2, job type 1 of 1, experience 1 of 1 = 5 of 10
    const half = jobEligibility(job({ skills: ["Go"], location: "Pune", experienceMax: null }), me({ preferredJobTypes: ["FULL_TIME"] }));
    expect(half.match!.percent).toBe(50);
    expect(half.eligible).toBe(false);
  });

  it("compares roles and skills sensibly", () => {
    for (const [role, title] of [["Frontend Developer", "Senior Front-end Engineer"], ["Software Engineer", "MERN Stack Developer"], ["Frontend Engineer", "Software Engineering Intern"], ["Full Stack Developer", "Fullstack Engineer"], ["analyst", "Data Analyst"], ["Software Engineer", "Summer Intern"]] as const)
      expect([role, title, roleMatches(role, title)]).toEqual([role, title, true]);
    for (const [role, title] of [["MERN stack", "Software Tester"], ["Software Engineer", "Software Tester"], ["Software Engineer", "Design Engineer"], ["Software Engineer", "Business Development Executive"], ["Frontend Engineer", "Data Analyst"], ["Backend Developer", "Frontend Developer"]] as const)
      expect([role, title, roleMatches(role, title)]).toEqual([role, title, false]);
    // "React" is the job's "React.js"
    expect(preferenceMatch(job(), me({ skills: ["react", "NodeJS", "express"] })).matched).toEqual(["MERN stack", "React.js", "Node.js", "Express.js", "Chennai"]);
  });

  it("is enforced when applying, and shown the same on the job page", async () => {
    await updatePreferences(student, { preferredRoles: ["Frontend Engineer"], preferredLocations: [], skills: ["React", "TypeScript"], preferredWorkModes: [], preferredJobTypes: [] });
    const resume = await addUploadedResume(student, { key: "resumes/test/p.pdf", contentType: "application/pdf", size: 10, name: "p.pdf" });
    expect((await getJobForStudent(student, ids.unrelated!)).eligibility).toMatchObject({ eligible: false, brief: ["Role mismatch", "Missing skills: Negotiation"] });
    await expect(applyToJob(student, { jobId: ids.unrelated!, resumeId: resume.id, answers: {} })).rejects.toThrow(/Not eligible: This role isn't one of your preferred roles/);
    await expect(applyToJob(student, { jobId: ids.frontend!, resumeId: resume.id, answers: {} })).resolves.toMatchObject({ jobId: ids.frontend });
  });
});

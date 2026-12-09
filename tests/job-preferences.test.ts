import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob, getJobPreferences, searchJobs } from "@/lib/services/jobs";
import { preferenceMatch } from "@/lib/services/job-match";
import { updatePreferences } from "@/lib/services/student";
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

  it("recommends only jobs that fit, best match first", async () => {
    const res = await searchJobs(student, { view: "recommended" });
    expect(res.view).toBe("recommended");
    // analyst: Chennai and below the salary; intern: an internship; senior: 5 years; sales: no role or skill
    expect(res.items.map((j) => j.id)).toEqual([ids.frontend]);
    expect(res.items[0]!.match).toMatchObject({ percent: 100, matched: ["Frontend Engineer", "React", "TypeScript", "Bengaluru"] });
    expect((await getJobPreferences(student)).matching).toBe(1);
  });

  it("shows every job on All jobs, still with a match score", async () => {
    const res = await searchJobs(student, {});
    expect(res.view).toBe("all");
    expect(res.items.map((j) => j.id)).toEqual(expect.arrayContaining(Object.values(ids)));
    expect(res.items.find((j) => j.id === ids.unrelated)!.match!.percent).toBeLessThan(50);
    // "Best match" on all jobs: the senior role fits on everything but experience, so the student
    // is not eligible for it and it drops below every job they are eligible for.
    const byMatch = await listed({ sort: "match" });
    expect(byMatch[0]).toBe(ids.frontend);
    expect(byMatch.at(-1)).toBe(ids.senior);
    // Newest first, but still eligible jobs before the not-eligible one
    expect((await listed({})).at(-1)).toBe(ids.senior);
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
});

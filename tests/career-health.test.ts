import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { studentDashboard } from "@/lib/services/analytics";
import { jobSkillsFor, keySkillsFor, setTargetRole, skillsReadiness } from "@/lib/services/career";
import { createJob } from "@/lib/services/jobs";
import { applyToJob } from "@/lib/services/applications";
import { scheduleInterview } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { updateSetting } from "@/lib/services/admin";
import { future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, company: Actor, priya: Actor, rahul: Actor;
beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  priya = await makeStudent("Priya Sharma", "priya@student.test", { preferredRoles: "Data Analyst, Software Engineer" });
  rahul = await makeStudent("Rahul Verma", "rahul@student.test", { preferredRoles: "" });
  for (const skills of ["SQL, Power BI", "SQL, Excel"]) await createJob(company, { ...jobInput({ title: "Data Analyst", skills }), questions: [] }, { publish: true });
  await db.studentProfile.update({ where: { id: priya.studentId! }, data: { skillDetails: { set: [{ name: "sql", level: "ADVANCED", category: "TECHNICAL" }] }, skills: ["sql"] } });
});
beforeEach(() => db.careerHealthDay.deleteMany());

describe("A job's skills", () => {
  it("are scored by the level on the profile, against the same target as the dashboard", () => {
    expect(jobSkillsFor(["SQL", "React.js", "Power BI", "Excel", "Tableau"], [{ name: "sql", level: "EXPERT" }, { name: "ReactJS", level: "ADVANCED" }, { name: "Power BI", level: null }], ["Excel", "SQL"])).toEqual([
      { name: "SQL", points: 100, gap: 0, status: "strong" },
      { name: "React.js", points: 75, gap: 0, status: "strong" },
      { name: "Power BI", points: 50, gap: 25, status: "improve" },
      { name: "Excel", points: null, gap: 0, status: "resume" },
      { name: "Tableau", points: 0, gap: 75, status: "improve" },
    ]);
  });
});

describe("Key skills", () => {
  const jobs = [{ title: "Data Analyst", skills: ["SQL", "React.js"] }, { title: "Senior Data Analyst", skills: ["SQL"] }, { title: "Sales Executive", skills: ["Negotiation"] }];
  it("come from the role's own jobs, the most asked-for first, whatever the spelling", () => {
    expect(keySkillsFor("Data Analyst", jobs, [{ name: "sql", level: "EXPERT" }, { name: "ReactJS", level: null }])).toEqual([
      { name: "SQL", points: 100, demand: 100 }, { name: "React.js", points: 50, demand: 50 },
    ]);
    expect(keySkillsFor("Data Analyst", jobs, []).map((s) => s.points)).toEqual([0, 0]);
  });
  it("being above the target in one doesn't make up for another", () => {
    expect(skillsReadiness([{ name: "SQL", points: 100, demand: 1 }, { name: "Excel", points: 0, demand: 1 }])).toBe(50);
  });
});

describe("Career Health", () => {
  it("averages its parts and shows a change only once there is an earlier day for the same role", async () => {
    const { career, completion } = await studentDashboard(priya);
    expect(career.keySkills.map((s) => [s.name, s.points])).toEqual([["SQL", 75], ["Excel", 0], ["Power BI", 0]]);
    expect(career.health).toMatchObject({ score: Math.round((completion.percent + 0 + 33) / 3), change: null });
    const { score } = career.health!, studentId = priya.studentId!;
    const day = (ago: number) => new Date(Date.now() - ago * 86400_000).toISOString().slice(0, 10);
    await db.careerHealthDay.createMany({ data: [
      { studentId, day: day(60), role: "Data Analyst", score: 1 }, // too long ago
      { studentId, day: day(9), role: "Software Engineer", score: 2 }, // another role
      { studentId, day: day(5), role: "Data Analyst", score: score - 6 },
    ] });
    expect((await studentDashboard(priya)).career.health).toMatchObject({ change: 6, trend: [score - 6, score] });
    expect(await db.careerHealthDay.count({ where: { studentId } })).toBe(4); // one per day, however often it is opened
  });

  it("leaves skills out without a target role, and has no score while Career Readiness is off", async () => {
    const { career } = await studentDashboard(rahul);
    expect(career).toMatchObject({ role: null, keySkills: [] });
    expect(career.health!.parts).toHaveLength(2);
    await updateSetting(admin, "aiReadiness", false);
    try { expect((await studentDashboard(rahul)).career.health).toBeNull(); } finally { await updateSetting(admin, "aiReadiness", true); }
  });

  it("changes the target role only to one of the student's own", async () => {
    await setTargetRole(priya, "Software Engineer");
    expect((await studentDashboard(priya)).career.roles).toEqual(["Software Engineer", "Data Analyst"]);
    await setTargetRole(priya, "Data Analyst");
    await expect(setTargetRole(priya, "Astronaut")).rejects.toThrow(/job preferences/);
    await expect(setTargetRole(company, "Data Analyst")).rejects.toThrow();
  });
});

it("shows interview scores only once the employer shares them, and only to that student", async () => {
  const job = await createJob(company, { ...jobInput(), questions: [] }, { publish: true });
  const resume = await addUploadedResume(priya, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
  const app = await applyToJob(priya, { jobId: job.id, resumeId: resume.id, answers: {} });
  const iv = await scheduleInterview(company, { applicationId: app.id, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 30, mode: "ONLINE", meetingLink: "https://meet.example.com/x", panelistIds: [company.id] });
  const feedback = await db.interviewFeedback.create({ data: { interviewId: iv.id, authorId: company.id, score: 7, recommendation: "HIRE", sharedWithCandidate: false } });
  expect((await studentDashboard(priya)).feedback).toEqual([]);
  await db.interviewFeedback.update({ where: { id: feedback.id }, data: { sharedWithCandidate: true } });
  expect((await studentDashboard(priya)).feedback).toMatchObject([{ applicationId: app.id, percent: 70 }]);
  expect((await studentDashboard(rahul)).feedback).toEqual([]);
  expect((await studentDashboard(priya)).interviewed).toBe(1);
});

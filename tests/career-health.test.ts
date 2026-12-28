import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { studentDashboard } from "@/lib/services/analytics";
import { keySkillsFor, profileSkillScore, setTargetRole, skillsReadiness } from "@/lib/services/career";
import { careerHealthPage } from "@/lib/services/career-health";
import { createJob, getJobForStudent, searchJobs } from "@/lib/services/jobs";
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

describe("Skills match rate", () => {
  it("averages how close each of the job's skills is to the target, whatever the spelling", () => {
    const mine = { skills: ["sql", "ReactJS", "Excel"], skillDetails: [{ name: "sql", level: "EXPERT" as const }, { name: "ReactJS", level: "INTERMEDIATE" as const }] };
    expect(profileSkillScore(["SQL", "React.js", "Excel", "Tableau"], mine)).toEqual({ percent: 58, skills: [
      { name: "SQL", points: 100, target: 75, status: "strong" }, { name: "React.js", points: 50, target: 75, status: "improve" },
      { name: "Excel", points: 50, target: 75, status: "improve" }, { name: "Tableau", points: 0, target: 75, status: "missing" },
    ] });
    expect(profileSkillScore([], mine)).toBeNull();
  });

  it("is the same on every list, the job's page and the dashboard", async () => {
    const { items } = await searchJobs(priya, { view: "all" });
    expect(items.map((j) => j.skillScore!.percent)).toEqual([50, 50]);
    const lists = [await searchJobs(priya, { view: "eligible" }), await searchJobs(priya, { view: "recommended" }), (await studentDashboard(priya)).jobs, (await studentDashboard(priya)).eligible];
    for (const j of items) {
      expect((await getJobForStudent(priya, j.id)).skillScore).toEqual(j.skillScore);
      for (const l of lists) for (const same of l.items.filter((x) => x.id === j.id)) expect(same.skillScore).toEqual(j.skillScore);
    }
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
    expect(career.health!.parts.map((p) => [p.label, p.percent !== null])).toEqual([["Profile completeness", true], ["Technical skills", false], ["Resume readiness", true], ["Interview readiness", false]]);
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

it("counts an application that got to an interview in the tracker", async () => {
  const job = await createJob(company, { ...jobInput(), questions: [] }, { publish: true });
  const resume = await addUploadedResume(priya, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
  const app = await applyToJob(priya, { jobId: job.id, resumeId: resume.id, answers: {} });
  expect(await studentDashboard(priya)).toMatchObject({ shortlisted: 0, interviewed: 0, offered: 0 });
  await scheduleInterview(company, { applicationId: app.id, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 30, mode: "ONLINE", meetingLink: "https://meet.example.com/x", panelistIds: [company.id] });
  expect(await studentDashboard(priya)).toMatchObject({ shortlisted: 1, interviewed: 1, offered: 0 });
});

it("counts interview scores only once the employer shares them, and only for that student", async () => {
  const iv = await db.interview.findFirstOrThrow({ where: { application: { studentId: priya.studentId! } } });
  const readiness = async (who: Actor) => (await careerHealthPage(who)).career.health!.parts.find((p) => p.label === "Interview readiness")!.percent;
  const feedback = await db.interviewFeedback.create({ data: { interviewId: iv.id, authorId: company.id, score: 7, recommendation: "HIRE", sharedWithCandidate: false } });
  expect(await readiness(priya)).toBeNull();
  await db.interviewFeedback.update({ where: { id: feedback.id }, data: { sharedWithCandidate: true } });
  expect([await readiness(priya), await readiness(rahul)]).toEqual([70, null]);
  // The page and the dashboard give the same score.
  expect((await careerHealthPage(priya)).career.health!.score).toBe((await studentDashboard(priya)).career.health!.score);
});

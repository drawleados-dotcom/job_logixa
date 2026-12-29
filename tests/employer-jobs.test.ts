import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { dayKey } from "@/lib/calendar-days";
import { endOfDay, startOfDay } from "@/lib/dates";
import { activeJobsWhere, closingSoonWhere, deadlinePassed, deadlinePassedWhere, jobBadge } from "@/lib/job-status";
import { companyDashboard } from "@/lib/services/analytics";
import { applyToJob } from "@/lib/services/applications";
import { createJob, searchJobs } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { jobSchema } from "@/lib/validation/job";
import { future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

/** Deadlines are saved as the day's midnight in UTC. */
const day = (offset: number) => new Date(`${dayKey(future(offset))}T00:00:00Z`);

describe("A job is open until 11:59 pm in India on its deadline", () => {
  const deadline = new Date("2026-12-29T00:00:00Z");
  const label = (now: string) => jobBadge({ status: "PUBLISHED", deadline }, new Date(now)).label;
  it("is open through the deadline day and closed from midnight", () => {
    expect(label("2026-12-29T07:10:00Z")).toBe("Closing Soon"); // 12:40 pm
    expect(label("2026-12-29T18:29:59Z")).toBe("Closing Soon"); // 11:59 pm
    expect(label("2026-12-29T18:30:00Z")).toBe("Deadline Passed"); // midnight
    expect(deadlinePassed(null)).toBe(false);
  });
  it("accepts today as a new job's deadline, not yesterday", () => {
    const ok = (d: Date) => jobSchema.safeParse(jobInput({ deadline: d.toISOString().slice(0, 10) })).success;
    expect([ok(day(0)), ok(day(-1))]).toEqual([true, false]);
  });
});

describe("Active jobs", () => {
  let company: Actor, student: Actor, resumeId: string;
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    await resetDb();
    const admin = await makeAdmin();
    company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
    student = await makeStudent("Priya Sharma", "priya@student.test", { preferredRoles: "Closes today, Closed yesterday" });
    resumeId = (await addUploadedResume(student, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" })).id;
    for (const [title, deadline] of [["Open ended", null], ["Later", day(30)], ["Closes today", day(0)], ["Closed yesterday", day(-1)], ["Closed long ago", day(-60)]] as const) {
      ids[title] = (await createJob(company, jobInput({ title, questions: [] }), { publish: true })).id;
      await db.job.update({ where: { id: ids[title] }, data: { deadline } });
    }
    await createJob(company, jobInput({ title: "Draft", questions: [] }));
  });
  const titles = async (where: object) => (await db.job.findMany({ where: { orgId: company.org!.id, ...where }, select: { title: true } })).map((j) => j.title).sort();

  it("are the same jobs on the dashboard, the Jobs page and its Active filter", async () => {
    expect(await titles(activeJobsWhere())).toEqual(["Closes today", "Later", "Open ended"]);
    expect((await companyDashboard(company)).activeJobs).toBe(3);
  });
  it("leave the expired ones under Deadline Passed", async () => {
    expect(await titles(deadlinePassedWhere())).toEqual(["Closed long ago", "Closed yesterday"]);
    expect(await titles(closingSoonWhere(new Date()))).toEqual(["Closes today"]);
  });
  it("count a record saved before jobs had a deadline field", async () => {
    await db.$runCommandRaw({ update: "Job", updates: [{ q: { title: "Open ended" }, u: { $unset: { deadline: "" } } }] });
    expect(await titles(activeJobsWhere())).toContain("Open ended");
    expect(await titles(deadlinePassedWhere())).not.toContain("Open ended");
  });
  it("accept applications on the last day only until it ends", async () => {
    expect((await searchJobs(student, {})).items.map((j) => j.title).sort()).toEqual(["Closes today", "Later", "Open ended"]);
    await expect(applyToJob(student, { jobId: ids["Closes today"]!, resumeId, answers: {} })).resolves.toBeTruthy();
    await expect(applyToJob(student, { jobId: ids["Closed yesterday"]!, resumeId, answers: {} })).rejects.toThrow();
  });
  it("agree between the label and the query at both ends of the day", async () => {
    const now = new Date();
    for (const at of [startOfDay(now), endOfDay(now)]) {
      const jobs = await db.job.findMany({ where: { orgId: company.org!.id, status: "PUBLISHED" } });
      const active = await titles(activeJobsWhere(at));
      expect(jobs.filter((j) => !deadlinePassed(j.deadline, at)).map((j) => j.title).sort()).toEqual(active);
    }
  });
});

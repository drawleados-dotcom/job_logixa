import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { companyDashboard } from "@/lib/services/analytics";
import { applyToJob, listPipeline, moveStage } from "@/lib/services/applications";
import { scheduleInterview, submitFeedback } from "@/lib/services/hiring";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { recruitmentHealth, severity, stageDue, type HealthApplication } from "@/lib/recruitment-health";
import { backdateInterview, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

const DAY = 86_400_000;
const now = new Date("2026-06-30T12:00:00Z");
const ago = (days: number) => new Date(+now - days * DAY);
const app = (over: Partial<HealthApplication>): HealthApplication => ({ stage: "NEW", stageChangedAt: now, history: [], interviews: [], offer: null, ...over });

describe("Recruitment health", () => {
  it("has no score until something is settled", () => {
    expect(recruitmentHealth([], ago(30), now).score).toBeNull();
    expect(recruitmentHealth([app({ stageChangedAt: ago(2) })], ago(30), now).score).toBeNull(); // still within the limit
  });

  it("scores on-time reviews, scorecards and accepted offers, each in the period it was settled", () => {
    const onTime = app({ stage: "REJECTED", stageChangedAt: ago(8), history: [{ toStage: "NEW", createdAt: ago(10) }, { toStage: "REJECTED", createdAt: ago(8) }] });
    const late = app({ stage: "NEW", stageChangedAt: ago(20) });
    const older = app({ stage: "REJECTED", stageChangedAt: ago(49), history: [{ toStage: "NEW", createdAt: ago(50) }, { toStage: "REJECTED", createdAt: ago(49) }] });
    const r = recruitmentHealth([onTime, late, older], ago(30), now);
    expect(r.parts[0]).toMatchObject({ met: 1, total: 2, percent: 50 });
    expect(r.score).toBe(50); // measures without data don't count
    expect(recruitmentHealth([onTime, late, older], ago(60), ago(30)).score).toBe(100);

    const offer = app({ stage: "OFFER_RELEASED", stageChangedAt: ago(90), offer: { status: "ACCEPTED", respondedAt: ago(3) }, interviews: [{ round: "HR", status: "COMPLETED", scheduledAt: ago(10), feedback: [] }] });
    const o = recruitmentHealth([offer], ago(30), now);
    expect(o.parts.map((p) => p.percent)).toEqual([null, null, 0, 100]);
    expect(o.score).toBe(50);
  });

  it("doesn't hold it against the company when a candidate withdraws in time", () => {
    const left = app({ stage: "WITHDRAWN", stageChangedAt: ago(9), history: [{ toStage: "NEW", createdAt: ago(10) }, { toStage: "WITHDRAWN", createdAt: ago(9) }] });
    expect(recruitmentHealth([left], ago(30), now).score).toBeNull();
  });

  it("starts an interview stage's clock at the interview, and ranks severity", () => {
    expect(stageDue("INTERVIEW_1", ago(20), [{ round: "ROUND_1", status: "SCHEDULED", scheduledAt: ago(1) }])).toEqual(new Date(+ago(1) + 7 * DAY));
    expect(stageDue("INTERVIEW_1", ago(20), [{ round: "ROUND_1", status: "CANCELLED", scheduledAt: ago(1) }])).toEqual(ago(13));
    expect(stageDue("ON_HOLD", ago(20))).toBeNull();
    expect([severity(3, 2, 7), severity(10, 1, 7), severity(1, 8, 7)]).toEqual(["Warning", "Critical", "Critical"]);
  });
});

describe("Employer dashboard", () => {
  let company: Actor, other: Actor, a1: string, a2: string;
  beforeAll(async () => {
    await resetDb();
    const admin = await makeAdmin();
    company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
    other = await makeCompany(admin, "Orbit", "hr@orbit.test");
    const job = await createJob(company, jobInput({ questions: [] }), { publish: true });
    const apply = async (name: string, email: string, skills: string) => {
      const s = await makeStudent(name, email, { skills });
      const r = await addUploadedResume(s, { key: `resumes/${email}.pdf`, contentType: "application/pdf", size: 1, name: "r.pdf" });
      return (await applyToJob(s, { jobId: job.id, resumeId: r.id, answers: {} })).id;
    };
    a1 = await apply("Priya Sharma", "priya@student.test", "ReactJS, TypeScript");
    a2 = await apply("Karan Mehta", "karan@student.test", "Photoshop");
  });

  it("recommends undecided applicants by skills and counts what is waiting", async () => {
    const d = await companyDashboard(company);
    expect(d).toMatchObject({ activeJobs: 1, total: 2, newApps: 2, inProgress: 2, bottlenecks: [], actions: { review: 2, reviewJobs: 1, scorecards: 0, draftOffers: 0 } });
    expect(d.recommended.map((c) => [c.name, c.percent])).toEqual([["Priya Sharma", 100]]);
  });

  it("finds delayed candidates, and the candidate list opens the same ones", async () => {
    await db.application.update({ where: { id: a2 }, data: { appliedAt: future(-40), stageChangedAt: future(-40) } });
    const d = await companyDashboard(company);
    expect(d.total).toBe(1); // applied before the last 30 days
    expect((await companyDashboard(company, "all")).total).toBe(2);
    expect(d.bottlenecks).toMatchObject([{ overdue: 1, severity: "Critical", limitDays: 5 }]);
    expect((await listPipeline(company, { stage: "NEW", delayed: "1" })).items.map((x) => x.id)).toEqual([a2]);
    expect((await listPipeline(company, { applied: "1m" })).items.map((x) => x.id)).toEqual([a1]);
  });

  it("asks for a scorecard once the interview has taken place", async () => {
    await moveStage(company, a1, "SHORTLISTED");
    const iv = await scheduleInterview(company, { applicationId: a1, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 45, mode: "PHONE", panelUserIds: [company.id] } as never);
    const before = await companyDashboard(company);
    expect(before.upcoming.map((i) => i.applicationId)).toEqual([a1]);
    expect(before.actions.scorecards).toBe(0);
    await backdateInterview(iv.id);
    expect((await companyDashboard(company)).actions.scorecards).toBe(1);
    await submitFeedback(company, iv.id, { score: 8, recommendation: "HIRE" });
    expect((await companyDashboard(company)).actions.scorecards).toBe(0);
  });

  it("shows another company nothing", async () => {
    expect(await companyDashboard(other, "all")).toMatchObject({ total: 0, inProgress: 0, bottlenecks: [], recommended: [], upcoming: [], health: { score: null } });
    expect((await listPipeline(other, { delayed: "1" })).total).toBe(0);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { companyDashboard, companyHealth } from "@/lib/services/analytics";
import { applyToJob, listPipeline, moveStage } from "@/lib/services/applications";
import { scheduleInterview, setInterviewStatus, submitFeedback } from "@/lib/services/hiring";
import { interviewsToScheduleCount } from "@/lib/services/recruitment-pace";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { healthBand, healthBasis, recruitmentHealth, stageDue, type HealthApplication } from "@/lib/recruitment-health";
import { backdateInterview, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

const DAY = 86_400_000;
const now = new Date("2026-06-30T12:00:00Z");
const ago = (days: number) => new Date(+now - days * DAY);
const app = (over: Partial<HealthApplication>): HealthApplication => ({ stage: "NEW", stageChangedAt: now, history: [], messages: [], interviews: [], offer: null, ...over });

describe("Recruitment health", () => {
  it("shares the weight of an indicator without data among the others", () => {
    const none = recruitmentHealth([], ago(30), now);
    expect([none.score, healthBasis(none.parts)]).toEqual([null, null]);
    const reviewed = app({ stage: "REJECTED", stageChangedAt: ago(8), history: [{ toStage: "NEW", createdAt: ago(10) }, { toStage: "REJECTED", createdAt: ago(8) }] });
    const one = recruitmentHealth([reviewed], ago(30), now); // only Screening Speed, all of it on time
    expect(one.score).toBe(100);
    expect(healthBasis(one.parts)).toBe("Based on 1 of 5 indicators. No data yet for Candidate Response, Interview Progress, Pipeline Movement, Offer Follow-through.");
    const interview = app({ interviews: [{ round: "ROUND_1", status: "SCHEDULED", scheduledAt: ago(10), durationMinutes: 60, updatedAt: ago(10), events: [] }] });
    // Screening 100% at 25, interviews 0% at 20: 25 of 45.
    expect(recruitmentHealth([reviewed, interview], ago(30), now).score).toBe(56);
  });

  it("uses the five indicators and their fixed weights", () => {
    const screening = app({ stage: "REJECTED", stageChangedAt: ago(8), history: [{ toStage: "NEW", createdAt: ago(10) }, { toStage: "REJECTED", createdAt: ago(8) }] });
    const response = app({ messages: [
      { fromCompany: false, createdAt: ago(10) }, { fromCompany: true, createdAt: ago(9) },
      { fromCompany: false, createdAt: ago(8) },
    ] });
    const interview = app({ interviews: [{ round: "ROUND_1", status: "SCHEDULED", scheduledAt: ago(10), durationMinutes: 60, updatedAt: ago(10), events: [] }] });
    const movement = app({
      stage: "SHORTLISTED",
      stageChangedAt: ago(14),
      history: [{ toStage: "SCREENING", createdAt: ago(15) }, { toStage: "SHORTLISTED", createdAt: ago(14) }],
    });
    const offerOnTime = app({ offer: { status: "ACCEPTED", sentAt: ago(8), expiresAt: ago(4), respondedAt: ago(5) } });
    const offerLate = app({ offer: { status: "SENT", sentAt: ago(8), expiresAt: ago(3), respondedAt: null } });

    const result = recruitmentHealth([screening, response, interview, movement, offerOnTime, offerLate], ago(30), now);
    expect(result.parts.map(({ label, weight, percent }) => [label, weight, percent])).toEqual([
      ["Screening Speed", 0.25, 100],
      ["Candidate Response", 0.2, 50],
      ["Interview Progress", 0.2, 0],
      ["Pipeline Movement", 0.2, 50],
      ["Offer Follow-through", 0.15, 50],
    ]);
    expect(result.score).toBe(53);
    expect(healthBasis(result.parts)).toBeNull();
  });

  it("gives interviews and offers until the end of their day in India", () => {
    // Held 10:00-11:00 am India time on 20 June. The offer's date is saved as midnight UTC, 5:30 am in India.
    const interview = (completedAt: string | null) => app({ interviews: [{ round: "ROUND_1", status: completedAt ? "COMPLETED" : "SCHEDULED", scheduledAt: new Date("2026-06-20T04:30:00Z"), durationMinutes: 60, updatedAt: now, events: completedAt ? [{ action: "COMPLETED", createdAt: new Date(completedAt) }] : [] }] });
    const offer = (respondedAt: string) => app({ offer: { status: "ACCEPTED", sentAt: new Date("2026-06-15T06:00:00Z"), expiresAt: new Date("2026-06-20T00:00:00Z"), respondedAt: new Date(respondedAt) } });
    const percent = (key: string, a: HealthApplication, at = now) => recruitmentHealth([a], null, at).parts.find((p) => p.key === key)!.percent;
    const lastMinute = "2026-06-20T18:29:00Z", nextDay = "2026-06-20T18:31:00Z"; // 11:59 pm and 12:01 am in India
    expect([percent("interviews", interview(lastMinute)), percent("interviews", interview(nextDay))]).toEqual([100, 0]);
    // Not marked yet: not counted that evening, late from the next day.
    expect([percent("interviews", interview(null), new Date(lastMinute)), percent("interviews", interview(null), new Date(nextDay))]).toEqual([null, 0]);
    expect([percent("offers", offer(lastMinute)), percent("offers", offer(nextDay))]).toEqual([100, 0]);
  });

  it("classifies score boundaries with the requested statuses and colors", () => {
    expect([100, 85, 84, 70, 69, 50, 49, 0].map((score) => healthBand(score))).toMatchObject([
      { label: "Excellent", tone: "success" },
      { label: "Excellent", tone: "success" },
      { label: "Good", tone: "success" },
      { label: "Good", tone: "success" },
      { label: "Needs Attention", tone: "warning" },
      { label: "Needs Attention", tone: "warning" },
      { label: "Critical", tone: "destructive" },
      { label: "Critical", tone: "destructive" },
    ]);
  });

  it("doesn't hold it against the company when a candidate withdraws in time", () => {
    const left = app({ stage: "WITHDRAWN", stageChangedAt: ago(9), history: [{ toStage: "NEW", createdAt: ago(10) }, { toStage: "WITHDRAWN", createdAt: ago(9) }] });
    expect(recruitmentHealth([left], ago(30), now).score).toBeNull();
  });

  it("starts an interview stage's clock at the interview, in business days", () => {
    // The interview was on Monday 29 June, so four business days end on Friday 3 July.
    expect(stageDue("INTERVIEW_1", ago(20), [{ round: "ROUND_1", status: "SCHEDULED", scheduledAt: ago(1) }])).toEqual(new Date(+ago(1) + 4 * DAY));
    // Without one it runs from Wednesday 10 June, over a weekend, to Tuesday 16 June.
    expect(stageDue("INTERVIEW_1", ago(20), [{ round: "ROUND_1", status: "CANCELLED", scheduledAt: ago(1) }])).toEqual(ago(14));
    expect(stageDue("ON_HOLD", ago(20))).toBeNull();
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
    expect(d).toMatchObject({ activeJobs: 1, total: 2, newApps: 2, inProgress: 2, actions: { review: 2, reviewJobs: 1, scorecards: 0, draftOffers: 0 } });
    expect(d.bottlenecks.map((b) => b.overdue)).toEqual([0, 0, 0, 0, 0]);
    expect(d.recommended.map((c) => [c.name, c.percent])).toEqual([["Priya Sharma", 100]]);
  });

  it("finds delayed candidates, and the candidate list opens the same ones", async () => {
    await db.application.update({ where: { id: a2 }, data: { appliedAt: future(-40), stageChangedAt: future(-40) } });
    const d = await companyDashboard(company);
    expect(d.total).toBe(1); // applied before the last 30 days
    expect((await companyDashboard(company, "all")).total).toBe(2);
    const h = await companyHealth(company); // the Recruitment Health page shows the dashboard's score
    expect(h.health).toEqual(d.health);
    expect(h.bottlenecks.map((b) => b.overdue)).toEqual(d.bottlenecks.map((b) => b.overdue));
    expect(d.bottlenecks.find((b) => b.kind === "screening")).toMatchObject({ overdue: 1, active: 2, severity: "Low sample" });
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

  it("counts interviews to schedule until they have a time, and again after a no-show", async () => {
    const waiting = async () => [(await companyDashboard(company)).toSchedule.total, await interviewsToScheduleCount(company)];
    // Priya's first interview was held above: that needs a decision, not a time.
    expect((await db.application.findUniqueOrThrow({ where: { id: a1 } })).stage).toBe("INTERVIEW_1");
    expect(await waiting()).toEqual([0, 0]);
    await moveStage(company, a2, "INTERVIEW_2");
    expect((await companyDashboard(company)).toSchedule).toMatchObject({ total: 1, first: [{ id: a2, name: "Karan Mehta", round: "ROUND_2" }] });
    expect(await waiting()).toEqual([1, 1]);
    expect(await interviewsToScheduleCount({ ...company, memberRole: "INTERVIEWER" })).toBe(0); // can't schedule
    expect(await interviewsToScheduleCount(other)).toBe(0);
    const iv = await scheduleInterview(company, { applicationId: a2, round: "ROUND_2", scheduledAt: future(3), durationMinutes: 45, mode: "PHONE", panelUserIds: [company.id] } as never);
    expect(await waiting()).toEqual([0, 0]);
    await backdateInterview(iv.id);
    await setInterviewStatus(company, iv.id, "NO_SHOW");
    expect(await waiting()).toEqual([1, 1]);
  });

  it("shows another company nothing", async () => {
    expect(await companyDashboard(other, "all")).toMatchObject({ total: 0, inProgress: 0, recommended: [], upcoming: [], health: { score: null } });
    expect((await listPipeline(other, { delayed: "1" })).total).toBe(0);
  });
});

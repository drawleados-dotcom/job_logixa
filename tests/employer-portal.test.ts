import { beforeAll, describe, expect, it } from "vitest";
import type { OrgMemberRole } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { bottleneckSummary, classify, detectBottlenecks, interviewerAvailability, recommendedActions, type BottleneckApp } from "@/lib/bottlenecks";
import { addDays, dayKey, monthGrid, parseDay, parseMonth, weekOf } from "@/lib/calendar-days";
import { closingSoonWhere, jobBadge } from "@/lib/job-status";
import { notify } from "@/lib/notify";
import { businessDue, DEFAULT_SLA, slaOf } from "@/lib/recruitment-sla";
import { largestDelay } from "@/lib/recruitment-insights";
import { healthAdvice, type HealthPart } from "@/lib/recruitment-health";
import { talentMatch, verifiedSkills } from "@/lib/talent-match";
import { applyToJob, listPipeline, moveStage, pipelineStageCounts } from "@/lib/services/applications";
import { recruitmentAnalytics } from "@/lib/services/analytics";
import { bottleneckReport, escalateApproval, remindAssessment } from "@/lib/services/bottlenecks";
import { campusOverview, discoverColleges } from "@/lib/services/campus";
import { scheduleInterview } from "@/lib/services/hiring";
import { createJob } from "@/lib/services/jobs";
import { updateBranding, updateNotificationPrefs, updateRecruitmentSla } from "@/lib/services/org";
import { getRecruitmentSla } from "@/lib/services/recruitment-pace";
import { addUploadedResume } from "@/lib/services/student";
import { getTalentProfile, saveCandidate, searchTalent } from "@/lib/services/talent";
import { createTask, deleteTask, listTasks, reassignTask, recruiterWorkload, setTaskStatus, taskCounts } from "@/lib/services/tasks";
import { actor, future, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

const now = new Date("2026-06-30T12:00:00Z"); // a Tuesday
const DAY = 86_400_000;
const ago = (d: number) => new Date(+now - d * DAY);
const candidate = (id: string, over: Partial<BottleneckApp> = {}): BottleneckApp => ({
  id, name: id, jobTitle: "Engineer", stage: "NEW", stageLabel: "New", stageChangedAt: now, appliedAt: now, assignedTo: null, interviews: [], offer: null, messages: [], ...over,
});

describe("Recruitment SLAs", () => {
  it("counts business days and falls back to the defaults", () => {
    expect(businessDue(new Date("2026-06-26T12:00:00Z"), 3)).toEqual(new Date("2026-07-01T12:00:00Z")); // Friday + 3 skips the weekend
    expect(DEFAULT_SLA).toMatchObject({ screeningDays: 3, assessmentDays: 5, technicalInterviewDays: 4, hrInterviewDays: 3, offerApprovalDays: 5 });
    expect(slaOf({ screeningDays: 2, assessmentDays: 0 })).toEqual({ ...DEFAULT_SLA, screeningDays: 2 });
  });
});

describe("Bottleneck detector", () => {
  it("rates a step by its overdue share, once there are enough candidates", () => {
    const of = (overdue: number, active: number) => { const c = classify(overdue, active); return typeof c === "string" ? c : (c as { severity: string }).severity; };
    expect([of(0, 10), of(9, 100), of(10, 100), of(19, 100), of(20, 100), of(4, 4)]).toEqual(["Healthy", "Healthy", "Warning", "Warning", "Critical", "Low sample"]);
  });

  it("reports all five bottlenecks, and lists who is waiting and what to do", () => {
    const late = candidate("Late", { stageChangedAt: ago(14), appliedAt: ago(14) });
    const list = detectBottlenecks([late, ...[1, 2, 3, 4].map((n) => candidate(`On time ${n}`))], DEFAULT_SLA, now);
    expect(list.map((b) => b.kind)).toEqual(["screening", "interview", "assessment", "approval", "communication"]);
    expect(list[0]).toMatchObject({ active: 5, overdue: 1, rate: 20, severity: "Critical" });
    expect(list[0]!.rows).toMatchObject([{ id: "Late", name: "Late", jobTitle: "Engineer", waitingDays: 10, href: expect.stringContaining("/company/candidates/Late") }]);
  });

  it("sums the stages up and recommends an action for each one with overdue candidates, the most overdue first", () => {
    const offer = (id: string) => candidate(id, { stage: "SELECTED", stageChangedAt: ago(14), appliedAt: ago(14), messages: [{ fromCompany: true, createdAt: now }] });
    const list = detectBottlenecks([candidate("Late", { stageChangedAt: ago(14), appliedAt: ago(14), messages: [{ fromCompany: true, createdAt: now }] }), offer("A"), offer("B"), candidate("On time")], DEFAULT_SLA, now);
    expect(bottleneckSummary(list)).toEqual({ overdue: 3, critical: 0, longestDelay: 7 }); // 10 business days, 3 allowed for screening
    expect(recommendedActions(list)).toEqual([
      { kind: "approval", title: "Escalate approvals", detail: "2 offers awaiting a decision" },
      { kind: "screening", title: "Assign recruiters", detail: "1 application overdue" },
    ]);
    const rated = [{ ...list[3]!, severity: "Warning" as const }, { ...list[0]!, severity: "Critical" as const }];
    expect(recommendedActions(rated).map((r) => r.kind)).toEqual(["screening", "approval"]); // critical first, though fewer are overdue
    const none = detectBottlenecks([], DEFAULT_SLA, now);
    expect(bottleneckSummary(none)).toEqual({ overdue: 0, critical: 0, longestDelay: 0 });
    expect(recommendedActions(none)).toEqual([]);
  });

  it("suggests slots only when an interviewer is free", () => {
    const start = new Date("2026-07-01T00:00:00Z");
    const busy = [{ userId: "a", start, end: new Date(+start + 4 * DAY) }];
    const r = interviewerAvailability([{ id: "a", name: "Asha" }, { id: "b", name: "Bala" }], busy, now);
    expect(r.interviewers.map((i) => [i.name, i.available])).toEqual([["Bala", true], ["Asha", false]]);
    expect(r.slots.length).toBeGreaterThan(0);
    expect(r.slots.every((s) => s.free.length === 1 && s.free[0] === "Bala")).toBe(true);
  });
});

describe("Largest current delay", () => {
  it("names the step with the most overdue candidates, and nothing when nobody is late", () => {
    const b = (title: string, overdue: number) => ({ title, overdue, active: 10, recommendation: "Do it." });
    expect(largestDelay([b("Interview Bottleneck", 2), b("Screening Bottleneck", 6)])).toEqual({ title: "Screening is the largest current delay.", text: "6 of 10 overdue. Do it." });
    expect(largestDelay([b("Interview Bottleneck", 0)])).toBeNull();
  });
});

describe("Health advice", () => {
  it("puts indicators below 50% first", () => {
    const part = (key: string, percent: number | null) => ({ key, label: key, weight: 0.2, percent }) as unknown as HealthPart;
    const r = healthAdvice([part("screening", 30), part("response", 95), part("interview", null), part("movement", 60), part("offer", 100)]);
    expect(r.priorities).toHaveLength(1);
    expect(r.recommendations.length + r.priorities.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Calendar days and job status", () => {
  it("puts an interview on the day of its own time zone", () => {
    const d = new Date("2026-06-30T20:00:00Z");
    expect([dayKey(d, "Asia/Kolkata"), dayKey(d, "America/New_York")]).toEqual(["2026-07-01", "2026-06-30"]);
    expect(weekOf("2026-07-05")).toEqual({ from: "2026-06-29", to: "2026-07-05" });
    expect(monthGrid("2026-02").length % 7).toBe(0);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect([parseDay("2026-02-30"), parseDay("x"), parseMonth("2026-13"), parseMonth("2026-12")]).toEqual([null, null, null, "2026-12"]);
  });
  it("labels published jobs by their deadline", () => {
    const label = (deadline: Date | null) => jobBadge({ status: "PUBLISHED", deadline }, now).label;
    expect([label(null), label(new Date(+now + 3 * DAY)), label(new Date(+now + 30 * DAY)), label(ago(1))]).toEqual(["Active", "Closing Soon", "Active", "Deadline Passed"]);
  });
});

describe("Talent match", () => {
  it("verifies skills with evidence and scores required skills highest", () => {
    const c = { skills: ["React", "SQL"], degree: "B.E.", graduationYear: 2026, cgpa: 8, resumeSkills: ["ReactJS"], projectSkills: [], certifications: [] };
    expect(verifiedSkills(c)).toEqual(["React"]);
    const job = { id: "j", title: "Dev", skills: ["React", "Go"], preferredSkills: [], eligibleDegrees: [], graduationYears: [], minCgpa: null };
    const m = talentMatch(job, c, verifiedSkills(c));
    expect(m.missing).toEqual(["Go"]);
    expect(m.percent).toBeGreaterThan(0);
    expect(m.percent).toBeLessThan(talentMatch({ ...job, skills: ["React"] }, c, ["React"]).percent);
  });
});

describe("Employer portal services", () => {
  let owner: Actor, other: Actor, hr: Actor, recruiter: Actor, interviewer: Actor, priya: Actor, hidden: Actor, open: Actor, jobId: string, appId: string, collegeId: string;
  const join = async (name: string, role: OrgMemberRole) => {
    const u = await db.user.create({ data: { name, email: `${name.toLowerCase()}@nimbus.test`, role: "COMPANY", emailVerifiedAt: new Date(), onboardedAt: new Date() } });
    await db.orgMember.create({ data: { orgId: owner.org!.id, userId: u.id, role } });
    return actor(u.id);
  };
  beforeAll(async () => {
    await resetDb();
    const admin = await makeAdmin();
    owner = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
    other = await makeCompany(admin, "Orbit", "hr@orbit.test");
    collegeId = (await makeCollege(admin, "Coast University", "tpo@coast.test")).org!.id;
    [hr, recruiter, interviewer] = [await join("Hema", "HR_MANAGER"), await join("Ravi", "RECRUITER"), await join("Indu", "INTERVIEWER")];
    const job = await createJob(owner, jobInput({ questions: [], deadline: future(3) }), { publish: true });
    jobId = job.id;
    priya = await makeStudent("Priya Sharma", "priya@student.test", { skills: "React, TypeScript" });
    hidden = await makeStudent("Hidden Student", "hidden@student.test", { skills: "React" });
    open = await makeStudent("Omar Open", "open@student.test", { skills: "React" });
    await db.studentProfile.updateMany({ data: { openToRecruiters: false } });
    await db.studentProfile.update({ where: { id: open.studentId! }, data: { openToRecruiters: true, collegeId, collegeLinkStatus: "VERIFIED" } });
    const r = await addUploadedResume(priya, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "r.pdf" });
    appId = (await applyToJob(priya, { jobId, resumeId: r.id, answers: {} })).id;
  }, 120_000);

  it("assigns, filters, moves and deletes tasks, by role", async () => {
    const input = { title: "Review applications", priority: "HIGH" as const, dueAt: future(2).toISOString(), assigneeId: interviewer.id, applicationId: appId };
    await expect(createTask(interviewer, input as never)).rejects.toThrow();
    await expect(createTask(owner, { ...input, assigneeId: other.id } as never)).rejects.toThrow(/active member/);
    const t = await createTask(recruiter, input as never);
    expect(await db.notification.count({ where: { userId: interviewer.id, type: "task.assigned" } })).toBe(1);
    expect((await listTasks(owner, { assignee: interviewer.id, priority: "HIGH", q: "review" })).map((x) => x.id)).toEqual([t.id]);
    expect(await listTasks(other)).toEqual([]);
    await setTaskStatus(interviewer, t.id, "IN_PROGRESS");
    expect(await taskCounts(owner.org!.id)).toMatchObject({ overdue: 0, inProgress: 1, completed: 0 });
    await db.recruitmentTask.update({ where: { id: t.id }, data: { dueAt: ago(1) } });
    expect((await recruiterWorkload(owner)).find((m) => m.id === interviewer.id)).toMatchObject({ pending: 1, overdue: 1 });
    await reassignTask(hr, t.id, hr.id);
    await expect(setTaskStatus(interviewer, t.id, "COMPLETED")).rejects.toThrow();
    await setTaskStatus(hr, t.id, "COMPLETED");
    expect(await taskCounts(owner.org!.id)).toMatchObject({ overdue: 0, completed: 1 });
    await expect(setTaskStatus(other, t.id, "OPEN")).rejects.toThrow();
    await expect(deleteTask(hr, t.id)).rejects.toThrow();
    await deleteTask(recruiter, t.id);
  });

  it("finds only students open to recruiters and its own applicants, and saves them", async () => {
    const found = await searchTalent(owner, {});
    expect(found.items.map((c) => c.name).sort()).toEqual(["Omar Open", "Priya Sharma"]);
    expect((await searchTalent(other, {})).items.map((c) => c.name)).toEqual(["Omar Open"]);
    expect((await searchTalent(owner, { collegeId })).items.map((c) => c.name)).toEqual(["Omar Open"]);
    expect((await searchTalent(owner, { q: "priya", graduationYear: "2026", location: "chennai" })).total).toBe(1);
    await expect(searchTalent(interviewer, {})).rejects.toThrow();
    await expect(getTalentProfile(owner, hidden.studentId!)).rejects.toThrow();
    await expect(saveCandidate(owner, hidden.studentId!, true)).rejects.toThrow();
    await saveCandidate(recruiter, priya.studentId!, true);
    expect((await searchTalent(hr, { saved: "1" })).items).toMatchObject([{ name: "Priya Sharma", saved: true }]);
    expect((await getTalentProfile(owner, priya.studentId!)).applications).toHaveLength(1);
    await saveCandidate(recruiter, priya.studentId!, false);
    expect((await searchTalent(owner, {})).savedCount).toBe(0);
  });

  it("filters applications by skill, and loads the board's stages", async () => {
    expect((await listPipeline(owner, { skill: "reactjs" })).total).toBe(1);
    expect((await listPipeline(owner, { skill: "Cobol" })).total).toBe(0);
    expect((await pipelineStageCounts(owner, {})).NEW).toBe(1);
    expect((await listPipeline(owner, {}, { all: true, stages: ["OFFER_RELEASED"] })).total).toBe(0);
  });

  it("uses the company's own SLAs, which HR managers may change and recruiters may not", async () => {
    await expect(updateRecruitmentSla(recruiter, { ...DEFAULT_SLA })).rejects.toThrow();
    await expect(updateRecruitmentSla(hr, { ...DEFAULT_SLA, screeningDays: 0 })).rejects.toThrow();
    await updateRecruitmentSla(hr, { ...DEFAULT_SLA, screeningDays: 20 });
    expect((await getRecruitmentSla(owner.org!.id)).screeningDays).toBe(20);
    expect((await getRecruitmentSla(other.org!.id)).screeningDays).toBe(3);
    await db.application.update({ where: { id: appId }, data: { stageChangedAt: future(-14) } });
    const screening = async () => (await bottleneckReport(owner)).bottlenecks.find((b) => b.kind === "screening")!;
    expect((await screening()).overdue).toBe(0);
    await updateRecruitmentSla(owner, { ...DEFAULT_SLA });
    expect((await screening()).rows).toMatchObject([{ id: appId, name: "Priya Sharma" }]);
    expect((await bottleneckReport(interviewer)).canAct).toBe(false);
    expect((await bottleneckReport(other)).bottlenecks.every((b) => b.active === 0)).toBe(true);
  });

  it("reminds and escalates, only from the right stage", async () => {
    await expect(remindAssessment(owner, appId)).rejects.toThrow(/assessment stage/);
    await moveStage(owner, appId, "SELECTED");
    await expect(escalateApproval(interviewer, appId)).rejects.toThrow();
    await escalateApproval(recruiter, appId);
    expect((await db.notification.findMany({ where: { type: "sla.escalation" } })).map((n) => n.userId).sort()).toEqual([hr.id, owner.id].sort());
  });

  it("stops the notifications a member turned off, for that member only", async () => {
    await updateNotificationPrefs(hr, { enabled: ["applications"] });
    await notify({ userIds: [hr.id, owner.id], type: "offer.accepted", title: "t", body: "b", email: false });
    await notify({ userIds: [hr.id], type: "org.verified", title: "t", body: "b", email: false });
    expect(await db.notification.count({ where: { userId: hr.id, type: "offer.accepted" } })).toBe(0);
    expect(await db.notification.count({ where: { userId: owner.id, type: "offer.accepted" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: hr.id, type: "org.verified" } })).toBe(1);
  });

  it("saves branding for administrators only", async () => {
    const v = { description: "We build great software for our customers.", mission: "Help people", culture: "", employeeStories: [{ name: "Asha", role: "Engineer", story: "I joined as an intern." }], internshipPrograms: [{ title: "Summer 2027", duration: "3 months", description: "" }] };
    await expect(updateBranding(hr, v)).rejects.toThrow();
    await updateBranding(owner, v);
    expect(await db.organization.findUnique({ where: { id: owner.org!.id } })).toMatchObject({ mission: "Help people", culture: null, employeeStories: [{ name: "Asha" }], internshipPrograms: [{ title: "Summer 2027" }] });
    await updateBranding(owner, { ...v, employeeStories: [] });
    expect((await db.organization.findUnique({ where: { id: owner.org!.id } }))!.employeeStories).toEqual([]);
  });

  it("counts campus activity and jobs closing soon", async () => {
    await db.application.update({ where: { id: appId }, data: { stage: "SHORTLISTED" } });
    await scheduleInterview(owner, { applicationId: appId, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 45, mode: "CAMPUS", venue: "Hall A", timezone: "Asia/Kolkata", panelistIds: [] } as never);
    expect(await campusOverview(owner)).toMatchObject({ partners: 0, activeDrives: 0, registered: 0, interviews: 1 });
    expect((await discoverColleges(owner, { q: "coast" })).colleges).toMatchObject([{ name: "Coast University", students: 1, open: 1, applicants: 0 }]);
    expect((await discoverColleges(owner, { partner: "1" })).total).toBe(0);
    expect(await db.job.count({ where: { orgId: owner.org!.id, ...closingSoonWhere(new Date()) } })).toBe(1);
  });

  it("reports analytics by week for the chosen dates", async () => {
    const a = await recruitmentAnalytics(owner, { range: { from: future(-20), to: future(1) } });
    expect(a.byWeek.reduce((n, w) => n + w.count, 0)).toBe(1);
    expect(a.rates).toMatchObject({ interviewed: 100, offersAccepted: 0 });
    expect((await recruitmentAnalytics(owner, { range: { from: future(-200), to: future(-100) } })).total).toBe(0);
  });
});

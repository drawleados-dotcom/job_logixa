import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob, searchJobs, setJobStatus } from "@/lib/services/jobs";
import { applyToJob, getStudentApplication, listPipeline, listStudentApplications, moveStage, withdrawApplication, getCandidate } from "@/lib/services/applications";
import { confirmInterview, createOffer, hireCandidate, respondToOffer, scheduleInterview, sendOffer, submitFeedback } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { actor, backdateInterview, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, company: Actor, student: Actor, other: Actor;
let jobId: string, questionId: string, resumeId: string, appId: string;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  student = await makeStudent("Priya Sharma", "priya@student.test");
  other = await makeStudent("Karan Mehta", "karan@student.test", { cgpa: 6.1 });
  const r = await addUploadedResume(student, { key: "resumes/test/priya.pdf", contentType: "application/pdf", size: 1234, name: "priya.pdf" });
  resumeId = r.id;
});

describe("Workflow A – company posts job → student applies → hire", () => {
  it("4. company creates and publishes a job; it appears in the marketplace", async () => {
    const job = await createJob(company, jobInput({ minCgpa: 7 }));
    jobId = job.id;
    questionId = (await db.screeningQuestion.findFirstOrThrow({ where: { jobId } })).id;
    expect((await searchJobs(student, {})).items.find((j) => j.id === jobId)).toBeUndefined(); // draft not visible
    await setJobStatus(company, jobId, "PUBLISHED");
    const res = await searchJobs(student, { q: "Frontend", mode: "HYBRID" });
    expect(res.items.map((j) => j.id)).toContain(jobId);
    expect((await searchJobs(student, { mode: "REMOTE" })).items.map((j) => j.id)).not.toContain(jobId);
  });

  it("5. student applies; validation, eligibility and duplicate protection are enforced", async () => {
    await expect(applyToJob(student, { jobId, resumeId, answers: {} })).rejects.toThrow(/Please answer/);
    const app = await applyToJob(student, { jobId, resumeId, coverLetter: "I love building UIs", answers: { [questionId]: "Great product" } });
    appId = app.id;
    expect(app.stage).toBe("NEW");
    expect(await db.applicationStageHistory.count({ where: { applicationId: appId } })).toBe(1);
    await expect(applyToJob(student, { jobId, resumeId, answers: { [questionId]: "again" } })).rejects.toThrow(/already have an active application/);

    // Ineligible student (CGPA 6.1 < 7) is rejected server-side
    const otherResume = await addUploadedResume(other, { key: "resumes/test/karan.pdf", contentType: "application/pdf", size: 1, name: "k.pdf" });
    await expect(applyToJob(other, { jobId, resumeId: otherResume.id, answers: { [questionId]: "x" } })).rejects.toThrow(/Minimum CGPA/);
    // Can't use someone else's resume
    await expect(applyToJob(other, { jobId, resumeId, answers: { [questionId]: "x" } })).rejects.toThrow();

    const notes = await db.notification.findMany({ where: { userId: company.id, type: "application.new" } });
    expect(notes).toHaveLength(1);
  });

  it("6. the application appears in the company CRM", async () => {
    const { items, total } = await listPipeline(company, { jobId });
    expect(total).toBe(1);
    expect(items[0]!.id).toBe(appId);
    const detail = await getCandidate(company, appId);
    expect(detail.app.answers[0]!.answer).toBe("Great product");
    expect(detail.app.student.user.name).toBe("Priya Sharma");
  });

  it("6b. recruiters see the mobile on the student's account, not a stale profile copy", async () => {
    await db.user.update({ where: { id: student.id }, data: { phone: "+917000000002", phoneVerifiedAt: new Date() } });
    await db.studentProfile.update({ where: { userId: student.id }, data: { phone: "+919999999999" } });
    expect((await listPipeline(company, { jobId })).items[0]!.student.phone).toBe("+917000000002");
    expect((await getCandidate(company, appId)).app.student.phone).toBe("+917000000002");
    // No number on the account: the profile's copy is still shown
    await db.user.update({ where: { id: student.id }, data: { phone: null, phoneVerifiedAt: null } });
    expect((await getCandidate(company, appId)).app.student.phone).toBe("+919999999999");
    await db.user.update({ where: { id: student.id }, data: { phone: "+917000000002", phoneVerifiedAt: new Date() } });
  });

  it("7. recruiter changes status with permission checks and history", async () => {
    await moveStage(company, appId, "SCREENING");
    await moveStage(company, appId, "SHORTLISTED", "Strong portfolio");
    await expect(moveStage(company, appId, "WITHDRAWN")).rejects.toThrow(/Only the candidate/);
    await expect(moveStage(student, appId, "SELECTED")).rejects.toThrow(/Company account required/);
    const history = await db.applicationStageHistory.findMany({ where: { applicationId: appId }, orderBy: { createdAt: "asc" } });
    expect(history.map((h) => h.toStage)).toEqual(["NEW", "SCREENING", "SHORTLISTED"]);
    expect(history[2]!.changedById).toBe(company.id);
  });

  it("8. the student sees the updated status", async () => {
    const { studentStage } = await getStudentApplication(student, appId);
    expect(studentStage).toBe("SHORTLISTED");
    const list = await listStudentApplications(student);
    expect(list.apps[0]!.studentStage).toBe("SHORTLISTED");
    expect(await db.notification.count({ where: { userId: student.id, type: "application.stage" } })).toBe(2);
  });

  it("9. interview scheduling advances the stage and notifies the student", async () => {
    await expect(scheduleInterview(company, { applicationId: appId, round: "ROUND_1", scheduledAt: future(2), mode: "ONLINE", panelistIds: [] })).rejects.toThrow(/meeting link/);
    const iv = await scheduleInterview(company, { applicationId: appId, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 45, mode: "ONLINE", meetingLink: "https://meet.example.com/abc", panelistIds: [company.id] });
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("INTERVIEW_1");
    expect((await getStudentApplication(student, appId)).studentStage).toBe("INTERVIEW_SCHEDULED");
    await confirmInterview(student, iv.id);
    expect((await db.interview.findUniqueOrThrow({ where: { id: iv.id } })).candidateConfirmed).toBe(true);

    await expect(submitFeedback(company, iv.id, { score: 8, recommendation: "HIRE" })).rejects.toThrow(/after the interview starts/);
    await backdateInterview(iv.id);
    await submitFeedback(company, iv.id, { score: 8, recommendation: "HIRE", strengths: "Clear thinking", sharedWithCandidate: true });
    const after = await getStudentApplication(student, appId);
    expect(after.studentStage).toBe("INTERVIEW_COMPLETED");
    expect(after.app.interviews[0]!.feedback).toHaveLength(1);

    // Editing changes the same scorecard, clears an emptied box and doesn't notify the candidate again.
    const told = () => db.notification.count({ where: { userId: student.id, type: "interview.feedback" } });
    expect(await told()).toBe(1);
    await submitFeedback(company, iv.id, { score: 6, recommendation: "HOLD", strengths: "", comments: "Second look", sharedWithCandidate: true });
    const cards = await db.interviewFeedback.findMany({ where: { interviewId: iv.id } });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ score: 6, recommendation: "HOLD", strengths: null, comments: "Second look", sharedWithCandidate: true });
    expect(await told()).toBe(1);
  });

  it("10. offer creation, acceptance and hiring", async () => {
    await expect(createOffer(company, { applicationId: appId, title: "Frontend Engineer", salary: 1000000, joiningDate: future(30) })).rejects.toThrow(/Selected/);
    await moveStage(company, appId, "SELECTED");
    const offer = await createOffer(company, { applicationId: appId, title: "Frontend Engineer", salary: 1000000, currency: "INR", joiningDate: future(30) });
    await sendOffer(company, offer.id);
    expect((await getStudentApplication(student, appId)).studentStage).toBe("OFFER_RECEIVED");
    await expect(hireCandidate(company, appId)).rejects.toThrow(/accept the offer/);
    await respondToOffer(student, offer.id, true);
    await expect(respondToOffer(student, offer.id, true)).rejects.toThrow(/not awaiting/);
    await hireCandidate(company, appId);
    const app = await db.application.findUniqueOrThrow({ where: { id: appId }, include: { student: true } });
    expect(app.stage).toBe("HIRED");
    expect(app.hiredAt).not.toBeNull();
    expect(app.student.placementStatus).toBe("PLACED");
    expect((await getStudentApplication(student, appId)).studentStage).toBe("HIRED");
    await expect(moveStage(company, appId, "REJECTED")).rejects.toThrow(/cannot be moved/);
  });

  it("students can withdraw their own active applications and re-apply later", async () => {
    const job2 = await createJob(company, jobInput({ title: "Backend Engineer", questions: [] }), { publish: true });
    const a = await applyToJob(student, { jobId: job2.id, resumeId, answers: {} });
    await withdrawApplication(student, a.id, "Accepted another offer");
    expect((await db.application.findUniqueOrThrow({ where: { id: a.id } })).stage).toBe("WITHDRAWN");
    await expect(withdrawApplication(student, a.id)).rejects.toThrow(/no longer be withdrawn/);
    // the partial unique index allows a new application after withdrawal
    await expect(applyToJob(student, { jobId: job2.id, resumeId, answers: {} })).resolves.toBeTruthy();
  });
});

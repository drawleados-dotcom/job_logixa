/**
 * Logixa P0 requirements (Portal Rqmt doc 2): registration & verification, MFA, roles, job approval,
 * eligibility & documents, placement policies, interviews, offers & joining, placement verification,
 * announcements, website content and data retention. All tests go through the service layer.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { completeMfaLogin, loginWithPassword, registerAccount, verifyEmail } from "@/lib/auth/service";
import { requestPhoneOtp, verifyPhoneOtp, normalizePhone } from "@/lib/auth/phone";
import { phoneError } from "@/lib/phone-format";
import { beginMfaEnrollment, confirmMfaEnrollment, totp } from "@/lib/auth/mfa";
import { createJob, searchJobs, setJobStatus } from "@/lib/services/jobs";
import { searchPublicJobs } from "@/lib/services/public-jobs";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { createOffer, declineRescheduleRequest, hireCandidate, requestInterviewReschedule, requestOfferClarification, respondOfferClarification, respondToOffer, rescheduleInterview, scheduleInterview, sendOffer, setInterviewOutcome, setInterviewStatus, upsertOfferTemplate, approveOfferTemplate } from "@/lib/services/hiring";
import { reviewJob, setOrgStatus, updateSetting, updateSubscription } from "@/lib/services/admin";
import { addStudentDocument, addUploadedResume, completeStudentOnboarding } from "@/lib/services/student";
import { reviewCollegeLink } from "@/lib/services/college";
import { updatePlacementPolicy } from "@/lib/services/placement-policy";
import { verifyPlacement, verifyAcademicRecord, listCollegePlacements } from "@/lib/services/placements";
import { createCollegeAnnouncement, createPlatformAnnouncement, studentAnnouncements } from "@/lib/services/announcements";
import { invitePlatformAdmin, publicContent, runRetention, submitContactMessage, upsertContent } from "@/lib/services/platform";
import { saveSearch, listSavedSearches } from "@/lib/services/saved-searches";
import { inviteMember } from "@/lib/services/org";
import { can, MATRIX } from "@/lib/permissions";
import { actor, backdateInterview, future, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb, studentRegistration, verifyPhone, PASSWORD } from "./helpers";

let admin: Actor, company: Actor, college: Actor;
let cse: string;

async function collegeStudent(name: string, email: string, extra: Record<string, unknown> = {}) {
  const s = await makeStudent(name, email, { collegeId: college.org!.id, departmentId: cse, graduationYear: 2026, cgpa: 8.5, preferredRoles: "", ...extra });
  await reviewCollegeLink(college, s.studentId!, true);
  await db.studentProfile.update({ where: { id: s.studentId! }, data: { degree: "B.E.", branch: "Computer Science & Engineering" } });
  const r = await addUploadedResume(s, { key: `resumes/test/${email}.pdf`, contentType: "application/pdf", size: 10, name: "cv.pdf" });
  return { s: await actor(s.id), resumeId: r.id };
}

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  company = await makeCompany(admin, "Logixa Test Corp", "hr@ltc.test");
  college = await makeCollege(admin, "Test Institute of Technology", "tpo@tit.test", "Computer Science:CSE, Mechanical:ME");
  cse = (await db.department.findFirstOrThrow({ where: { orgId: college.org!.id, code: "CSE" } })).id;
});

describe("WF-01 Student registration with mobile OTP", () => {
  it("normalises Indian mobile numbers and rejects invalid ones", () => {
    expect(normalizePhone("97412 35680")).toBe("+919741235680");
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
  });

  it("rejects wrong and made-up numbers with one short message, without the reason", () => {
    const wrong = ["33", "12345", "97412 3568", "97412 356801", "57412 35680", "+91 57412 35680", "abc"];
    const fake = ["1234567890", "9876543210", "+91 98765 43210", "0123456789", "9999999999", "9898989898", "+91 12345 67890"];
    for (const n of [...wrong, ...fake]) expect(phoneError(n), n).toBe("Enter a valid mobile number");
    expect(phoneError("97412 35680")).toBeNull();
  });

  it("requires a verified mobile number before onboarding; wrong codes count towards a limit", async () => {
    const { user, verification } = await registerAccount(studentRegistration("Otp Student", "otp@student.test"));
    await verifyEmail(verification!.token);
    const a = await actor(user.id);
    await expect(completeStudentOnboarding(a, { headline: "Student", skills: "React" })).rejects.toThrow(/Verify your mobile/);
    const { devCode } = await requestPhoneOtp(user.id);
    expect(devCode).toMatch(/^\d{6}$/);
    expect(await db.emailOutbox.count({ where: { channel: "SMS", to: user.phone! } })).toBe(1);
    const wrong = devCode === "000000" ? "111111" : "000000";
    await expect(verifyPhoneOtp(user.id, wrong)).rejects.toThrow(/Incorrect code/);
    await verifyPhoneOtp(user.id, devCode!);
    await expect(verifyPhoneOtp(user.id, devCode!)).rejects.toThrow(/expired/); // single use
    await completeStudentOnboarding(await actor(user.id), { headline: "Student", skills: "React, SQL" });
    const p = await db.studentProfile.findUniqueOrThrow({ where: { userId: user.id } });
    expect(p.skillDetails.map((x) => x.name)).toEqual(["React", "SQL"]);
  });

  it("partner-colleges-only mode refuses students without a listed college", async () => {
    await updateSetting(admin, "studentRegistrationMode", "PARTNER_COLLEGES");
    await expect(registerAccount(studentRegistration("Outsider", "outsider@student.test"))).rejects.toThrow(/partner colleges/);
    const ok = await registerAccount(studentRegistration("Insider", "insider@student.test", { collegeId: college.org!.id, collegeName: undefined, rollNumber: "CS101" }));
    expect((await db.studentProfile.findUniqueOrThrow({ where: { userId: ok.user.id } })).collegeLinkStatus).toBe("PENDING");
    await updateSetting(admin, "studentRegistrationMode", "OPEN");
  });
});

describe("10.1 Multi-factor authentication", () => {
  it("requires a TOTP code after the password, and recovery codes work once", async () => {
    const s = await makeStudent("Mfa User", "mfa@student.test");
    const { secret } = await beginMfaEnrollment(s.id);
    await expect(confirmMfaEnrollment(s.id, "000000")).rejects.toThrow(/didn't match/);
    const { recovery } = await confirmMfaEnrollment(s.id, totp(secret));
    expect(recovery).toHaveLength(8);
    const step1 = await loginWithPassword("mfa@student.test", PASSWORD);
    expect(step1.token).toBeNull();
    expect(step1.mfaChallenge).toBeTruthy();
    await expect(completeMfaLogin(step1.mfaChallenge!, "000000")).rejects.toThrow(/Incorrect code/);
    const ok = await completeMfaLogin(step1.mfaChallenge!, totp(secret));
    expect(ok.token).toBeTruthy();
    await expect(completeMfaLogin("tampered.1.x", totp(secret))).rejects.toThrow(/expired/);
    await completeMfaLogin(step1.mfaChallenge!, recovery[0]!);
    await expect(completeMfaLogin(step1.mfaChallenge!, recovery[0]!)).rejects.toThrow(/Incorrect code/);
  });
});

describe("9.2 Roles & permissions", () => {
  it("Platform Admins run operations but cannot change settings, billing or admin accounts", async () => {
    const { userId } = await invitePlatformAdmin(admin, { name: "Ops Person", email: "ops@platform.test" });
    await db.user.update({ where: { id: userId }, data: { status: "ACTIVE", emailVerifiedAt: new Date() } });
    const ops = await actor(userId);
    const pending = await makeCompany(admin, "Pending Co", "hr@pending.test", false);
    await setOrgStatus(ops, pending.org!.id, "VERIFIED");
    await expect(updateSetting(ops, "requireJobApproval", true)).rejects.toThrow(/Super Admin/);
    await expect(updateSubscription(ops, pending.org!.id, { plan: "ENTERPRISE", status: "ACTIVE", seats: 50 })).rejects.toThrow(/Super Admin/);
    await expect(invitePlatformAdmin(ops, { name: "X", email: "x@platform.test" })).rejects.toThrow(/Super Admin/);
  });

  it("the documented matrix agrees with the enforced role groups", () => {
    expect(can("RECRUITER", "job", "create")).toBe("org");
    expect(can("INTERVIEWER", "job", "create")).toBeUndefined();
    expect(can("PLATFORM_ADMIN", "settings", "edit")).toBeUndefined();
    expect(can("SUPER_ADMIN", "settings", "edit")).toBe(true);
    for (const c of MATRIX) for (const g of Object.values(c.grants)) for (const v of Object.values(g!)) expect([true, "own", "org", "oversight", "override"]).toContain(v);
  });
});

describe("WF-04 Job approval, archive and new posting fields", () => {
  it("routes first publication through admin approval when required", async () => {
    await updateSetting(admin, "requireJobApproval", true);
    const job = await createJob(company, jobInput({ title: "Approval Role", requisitionId: "REQ-9", preferredSkills: "Docker", hiringStages: "Test, Interview", salaryPeriod: "MONTH", questions: [] }), { publish: true });
    let j = await db.job.findUniqueOrThrow({ where: { id: job.id } });
    expect(j.status).toBe("PENDING_APPROVAL");
    expect(j).toMatchObject({ requisitionId: "REQ-9", preferredSkills: ["Docker"], hiringStages: ["Test", "Interview"], salaryPeriod: "MONTH" });
    expect((await searchPublicJobs({ q: "Approval Role" })).total).toBe(0);
    await reviewJob(admin, job.id, false, "Add a salary range");
    j = await db.job.findUniqueOrThrow({ where: { id: job.id } });
    expect(j).toMatchObject({ status: "DRAFT", approvalNote: "Add a salary range" });
    await setJobStatus(company, job.id, "PUBLISHED");
    await reviewJob(admin, job.id, true);
    expect((await searchPublicJobs({ q: "Approval Role" })).total).toBe(1);
    // Pausing and re-publishing does not need approval again
    await setJobStatus(company, job.id, "PAUSED");
    expect((await setJobStatus(company, job.id, "PUBLISHED")).status).toBe("PUBLISHED");
    await setJobStatus(company, job.id, "CLOSED");
    await setJobStatus(company, job.id, "ARCHIVED");
    expect((await db.job.findUniqueOrThrow({ where: { id: job.id } })).archivedAt).not.toBeNull();
    await updateSetting(admin, "requireJobApproval", false);
  });
});

describe("WF-05 Eligibility, required documents and college placement policy", () => {
  let jobId: string;
  it("checks degree eligibility and required documents at apply time", async () => {
    const { s, resumeId } = await collegeStudent("Doc Student", "doc@student.test");
    const job = await createJob(company, jobInput({ title: "Docs Required", eligibleDegrees: ["B.Tech"], requiredDocuments: ["TRANSCRIPT"], questions: [] }), { publish: true });
    jobId = job.id;
    await expect(applyToJob(s, { jobId, resumeId, answers: {} })).rejects.toThrow(/Degree must be B.Tech/);
    await db.job.update({ where: { id: jobId }, data: { eligibleDegrees: ["B.E.", "B.Tech"] } });
    await expect(applyToJob(s, { jobId, resumeId, answers: {} })).rejects.toThrow(/Attach the required documents: transcript/);
    const doc = await addStudentDocument(s, "TRANSCRIPT", { key: "documents/t.pdf", contentType: "application/pdf", size: 10, name: "t.pdf" });
    const app = await applyToJob(s, { jobId, resumeId, answers: {}, documentIds: [doc.id] });
    expect(app.documentIds).toEqual([doc.id]);
    // Applied, so it is listed under Applied jobs (filters still apply there)
    expect((await searchJobs(s, { view: "applied", degree: "B.E.", eligibleOnly: "1" })).items.map((x) => x.id)).toContain(jobId);
  });

  it("enforces the college's dream-offer and multiple-offer rules", async () => {
    await updatePlacementPolicy(college, { maxOffersPerStudent: 1, blockAfterPlacement: true, dreamOfferMinSalary: 2_000_000, minCgpa: 6, maxBacklogs: 1 });
    const { s, resumeId } = await collegeStudent("Policy Student", "policy@student.test");
    const a = await createJob(company, jobInput({ title: "Role A", salaryMax: 1_000_000, questions: [] }), { publish: true });
    const b = await createJob(company, jobInput({ title: "Role B", salaryMax: 1_200_000, questions: [] }), { publish: true });
    const dream = await createJob(company, jobInput({ title: "Dream Role", salaryMin: 2_000_000, salaryMax: 2_500_000, questions: [] }), { publish: true });
    const appA = await applyToJob(s, { jobId: a.id, resumeId, answers: {} });
    const appB = await applyToJob(s, { jobId: b.id, resumeId, answers: {} });
    for (const app of [appA, appB]) await moveStage(company, app.id, "SELECTED");
    const oA = await createOffer(company, { applicationId: appA.id, title: "Role A", salary: 1_000_000, joiningDate: future(-1) });
    const oB = await createOffer(company, { applicationId: appB.id, title: "Role B", salary: 1_200_000, joiningDate: future(30) });
    await sendOffer(company, oA.id);
    await sendOffer(company, oB.id);
    await respondToOffer(s, oA.id, true);
    await expect(respondToOffer(s, oB.id, true)).rejects.toThrow(/at most 1 offer/);
    await hireCandidate(company, appA.id);
    await verifyPlacement(college, appA.id);
    expect((await db.studentProfile.findUniqueOrThrow({ where: { id: s.studentId! } })).placementStatus).toBe("PLACED");
    const other = await createJob(company, jobInput({ title: "Role C", salaryMax: 900_000, questions: [] }), { publish: true });
    await expect(applyToJob(s, { jobId: other.id, resumeId, answers: {} })).rejects.toThrow(/dream/);
    await expect(applyToJob(s, { jobId: dream.id, resumeId, answers: {} })).resolves.toBeTruthy();
    await updatePlacementPolicy(college, { maxOffersPerStudent: null, blockAfterPlacement: false, dreamOfferMinSalary: null, minCgpa: null, maxBacklogs: null });
  });
});

describe("WF-07 Interview scheduling", () => {
  it("prevents double-booking, keeps a reschedule/cancel history and records the round decision", async () => {
    const { s, resumeId } = await collegeStudent("Interview Student", "iv@student.test");
    const j1 = await createJob(company, jobInput({ title: "IV One", questions: [] }), { publish: true });
    const j2 = await createJob(company, jobInput({ title: "IV Two", questions: [] }), { publish: true });
    const a1 = await applyToJob(s, { jobId: j1.id, resumeId, answers: {} });
    const a2 = await applyToJob(s, { jobId: j2.id, resumeId, answers: {} });
    const when = future(3);
    const iv = await scheduleInterview(company, { applicationId: a1.id, round: "ROUND_1", scheduledAt: when, durationMinutes: 60, mode: "CAMPUS", venue: "Block A", timezone: "Asia/Kolkata", panelistIds: [company.id] });
    expect(iv.timezone).toBe("Asia/Kolkata");
    await expect(scheduleInterview(company, { applicationId: a2.id, round: "ROUND_1", scheduledAt: new Date(when.getTime() + 30 * 60_000), mode: "ONLINE", meetingLink: "https://meet.example.com/x", panelistIds: [] })).rejects.toThrow(/conflict/i);
    await rescheduleInterview(company, iv.id, { scheduledAt: future(4), reason: "Panel unavailable" });
    const iv2 = await scheduleInterview(company, { applicationId: a2.id, round: "ROUND_1", scheduledAt: when, mode: "ONLINE", meetingLink: "https://meet.example.com/y", panelistIds: [] });
    await setInterviewStatus(company, iv2.id, "CANCELLED", "Role filled");
    const events = await db.interviewEvent.findMany({ where: { interviewId: { in: [iv.id, iv2.id] } }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.action)).toEqual(["SCHEDULED", "RESCHEDULED", "SCHEDULED", "CANCELLED"]);
    expect(events[1]!.reason).toBe("Panel unavailable");
    await backdateInterview(iv.id);
    await setInterviewOutcome(company, iv.id, { outcome: "PASS", note: "Strong" });
    expect((await db.interview.findUniqueOrThrow({ where: { id: iv.id } })).outcome).toBe("PASS");
  });
});

describe("Interview rescheduling by the candidate", () => {
  it("lets the candidate ask for a new time, and HR accept one of the times or decline", async () => {
    const { s, resumeId } = await collegeStudent("Resched Student", "resched@student.test");
    const job = await createJob(company, jobInput({ title: "Resched Role", questions: [] }), { publish: true });
    const app = await applyToJob(s, { jobId: job.id, resumeId, answers: {} });
    const iv = await scheduleInterview(company, { applicationId: app.id, round: "ROUND_1", scheduledAt: future(5), mode: "ONLINE", meetingLink: "https://meet.example.com/r", panelistIds: [] });

    await expect(requestInterviewReschedule(s, iv.id, { times: [], reason: "Exam that day" })).rejects.toThrow();
    await expect(requestInterviewReschedule(company, iv.id, { times: [future(6)], reason: "Exam that day" })).rejects.toThrow();
    const asked = [future(7), future(6)];
    await requestInterviewReschedule(s, iv.id, { times: asked, reason: "University exam that day" });
    let row = await db.interview.findUniqueOrThrow({ where: { id: iv.id } });
    // The time only changes once HR accepts; the suggested times are kept in order.
    expect(row.scheduledAt.getTime()).toBe(iv.scheduledAt.getTime());
    expect(row.rescheduleRequestTimes.map((t) => t.getTime())).toEqual([asked[1]!.getTime(), asked[0]!.getTime()]);

    // Declined: the time stays and the request is cleared
    await declineRescheduleRequest(company, iv.id, "Panel only free that day");
    row = await db.interview.findUniqueOrThrow({ where: { id: iv.id } });
    expect(row.rescheduleRequestedAt).toBeNull();
    expect(row.scheduledAt.getTime()).toBe(iv.scheduledAt.getTime());
    await expect(declineRescheduleRequest(company, iv.id)).rejects.toThrow(/no reschedule request/i);

    // Asked again and accepted: HR moves it to the candidate's time
    await requestInterviewReschedule(s, iv.id, { times: [asked[0]!], reason: "Still have the exam" });
    await rescheduleInterview(company, iv.id, { scheduledAt: asked[0]!, reason: "Moved to the time you asked for" });
    row = await db.interview.findUniqueOrThrow({ where: { id: iv.id } });
    expect(row.scheduledAt.getTime()).toBe(asked[0]!.getTime());
    expect(row).toMatchObject({ rescheduleRequestedAt: null, rescheduleRequestTimes: [], rescheduleCount: 1, candidateConfirmed: false });
    const events = await db.interviewEvent.findMany({ where: { interviewId: iv.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.action)).toEqual(["SCHEDULED", "RESCHEDULE_REQUESTED", "RESCHEDULE_DECLINED", "RESCHEDULE_REQUESTED", "RESCHEDULED"]);
  });
});

describe("WF-08 / WF-09 Offers from templates, clarification, joining and placement verification", () => {
  it("issues a templated offer, answers a question, confirms joining and lets the college verify it", async () => {
    const recruiterInvite = await inviteMember(company, { email: "rec@ltc.test", role: "RECRUITER" });
    expect(recruiterInvite.url).toBeTruthy();
    const { s, resumeId } = await collegeStudent("Offer Student", "offer@student.test");
    const job = await createJob(company, jobInput({ title: "Offer Role", questions: [] }), { publish: true });
    const app = await applyToJob(s, { jobId: job.id, resumeId, answers: {} });
    await moveStage(company, app.id, "SELECTED");
    const tplId = await upsertOfferTemplate(company, null, { name: "Std", title: "Offer — {{jobTitle}}", body: "Dear {{candidateName}}, we offer you {{jobTitle}} at {{companyName}} for {{salary}} per year, joining {{joiningDate}}." });
    expect((await db.offerTemplate.findUniqueOrThrow({ where: { id: tplId } })).approved).toBe(true); // owner-created
    await db.offerTemplate.update({ where: { id: tplId }, data: { approved: false } });
    await expect(createOffer(company, { applicationId: app.id, title: "Offer Role", salary: 900000, joiningDate: future(-1), templateId: tplId })).rejects.toThrow(/approved offer template/);
    await approveOfferTemplate(company, tplId);
    let offer = await createOffer(company, { applicationId: app.id, title: "Offer Role", salary: 900000, joiningDate: future(-1), templateId: tplId });
    offer = await createOffer(company, { applicationId: app.id, title: "Offer Role", salary: 950000, joiningDate: future(-1), templateId: tplId }); // revised → v2
    expect(offer.version).toBe(2);
    await sendOffer(company, offer.id);
    const sent = await db.offer.findUniqueOrThrow({ where: { id: offer.id } });
    expect(sent.letterKey).toMatch(/\.pdf$/); // generated from the template
    await requestOfferClarification(s, offer.id, "Is there a relocation allowance?");
    await respondOfferClarification(company, offer.id, "Yes, one month of housing.");
    await respondToOffer(s, offer.id, true);
    await hireCandidate(company, app.id);
    const joined = await db.offer.findUniqueOrThrow({ where: { id: offer.id }, include: { events: { orderBy: { createdAt: "asc" } } } });
    expect(joined.joinedAt).not.toBeNull();
    expect(joined.events.map((e) => e.type)).toEqual(["CREATED", "UPDATED", "SENT", "CLARIFICATION_REQUESTED", "CLARIFICATION_RESPONDED", "ACCEPTED", "JOINED"]);
    const placements = await listCollegePlacements(college, { status: "unverified" });
    expect(placements.map((p) => p.id)).toContain(app.id);
    await verifyPlacement(college, app.id);
    await expect(verifyPlacement(college, app.id)).rejects.toThrow(/already verified/);
    // Another college can't see or verify it
    const other = await makeCollege(admin, "Other College", "tpo@other.test");
    await expect(verifyPlacement(other, app.id)).rejects.toThrow(/not found/);
  });
});

describe("7.2 Academic verification and announcements", () => {
  it("lets the college verify academics and target announcements by department and batch", async () => {
    const { s: cs } = await collegeStudent("Ann CSE", "ann.cse@student.test");
    const me = (await db.department.findFirstOrThrow({ where: { orgId: college.org!.id, code: "ME" } })).id;
    const { s: mech } = await collegeStudent("Ann ME", "ann.me@student.test", { departmentId: me });
    await verifyAcademicRecord(college, cs.studentId!, true);
    expect((await db.studentProfile.findUniqueOrThrow({ where: { id: cs.studentId! } })).academicVerifiedAt).not.toBeNull();
    await createCollegeAnnouncement(college, { title: "CSE drive briefing", body: "Report to the seminar hall at 9am.", departmentIds: [cse], graduationYears: [2026], notify: false });
    expect((await studentAnnouncements(cs)).map((a) => a.title)).toContain("CSE drive briefing");
    expect((await studentAnnouncements(mech)).map((a) => a.title)).not.toContain("CSE drive briefing");
  });

  it("sends a Logixa announcement to every student's notifications", async () => {
    const { s } = await collegeStudent("Ann All", "ann.all@student.test");
    await createPlatformAnnouncement(admin, { title: "Scheduled maintenance", body: "Logixa is down on Sunday.", departmentIds: [], graduationYears: [], notify: false });
    expect(await db.notification.findFirst({ where: { userId: s.id, type: "announcement" } })).toMatchObject({ title: "Scheduled maintenance", body: "Logixa is down on Sunday." });
    expect((await studentAnnouncements(s)).map((a) => a.title)).not.toContain("Scheduled maintenance");
  });
});

describe("Public website, saved searches and data retention", () => {
  it("publishes admin content, accepts contact messages and saves searches", async () => {
    await upsertContent(admin, null, { kind: "FAQ", title: "Visible?", body: "Yes", audience: "GENERAL", sortOrder: 0, published: true });
    await upsertContent(admin, null, { kind: "FAQ", title: "Hidden?", body: "No", audience: "GENERAL", sortOrder: 1, published: false });
    expect((await publicContent("FAQ")).map((f) => f.title)).toEqual(["Visible?"]);
    await submitContactMessage({ name: "Visitor", email: "v@example.com", topic: "COLLEGE", message: "Please call me about onboarding." }, "1.2.3.4");
    await expect(submitContactMessage({ name: "Bot", email: "b@example.com", topic: "OTHER", message: "Buy cheap things now!!", website: "spam" })).rejects.toThrow();
    expect(await db.contactMessage.count()).toBe(1);
    const s = await makeStudent("Searcher", "search@student.test");
    await saveSearch(s, "Remote React", { q: "React", mode: "REMOTE", junk: "ignored" });
    expect((await listSavedSearches(s))[0]!.query).toEqual({ q: "React", mode: "REMOTE" });
  });

  it("retention deletes only old, read or used records", async () => {
    const s = await makeStudent("Retention", "ret@student.test");
    const old = new Date(Date.now() - 400 * 86400_000);
    await db.notification.create({ data: { userId: s.id, type: "t", title: "old unread", createdAt: old } });
    await db.notification.create({ data: { userId: s.id, type: "t", title: "old read", createdAt: old, readAt: old } });
    await verifyPhone(s.id); // creates a used OTP token (recent)
    const r = await runRetention();
    expect(r.notifications).toBe(1);
    expect((await db.notification.findMany({ where: { userId: s.id } })).map((n) => n.title)).toContain("old unread");
  });
});

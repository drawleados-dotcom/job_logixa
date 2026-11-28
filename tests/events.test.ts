import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { upsertEvent, setEventStatus, registerForEvent, setAttendance, issueCertificates, eventCertificatePdf } from "@/lib/services/events";
import { createJob } from "@/lib/services/jobs";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { scheduleInterview, sendInterviewReminders } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { actor, future, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

beforeAll(resetDb);

describe("Events, attendance and certificates", () => {
  it("publishes an event, registers students, enforces capacity, records attendance, issues certificates", async () => {
    const admin = await makeAdmin();
    const college = await makeCollege(admin, "Event College", "tpo@ev.test");
    const cse = (await db.department.findFirstOrThrow({ where: { orgId: college.org!.id, code: "CSE" } })).id;
    const s1 = await makeStudent("Eve One", "e1@ev.test", { collegeId: college.org!.id, departmentId: cse });
    const s2 = await makeStudent("Eve Two", "e2@ev.test", { collegeId: college.org!.id, departmentId: cse });
    const outsider = await makeStudent("Out Sider", "out@ev.test");
    for (const s of [s1, s2]) await db.studentProfile.update({ where: { id: s.studentId! }, data: { collegeLinkStatus: "VERIFIED" } });

    const id = await upsertEvent(college, null, { title: "AI Workshop", type: "WORKSHOP", startsAt: future(2).toISOString(), capacity: 1 });
    await expect(registerForEvent(await actor(s1.id), id)).rejects.toThrow(/not found/i); // draft not visible
    await setEventStatus(college, id, "PUBLISHED");
    await registerForEvent(await actor(s1.id), id);
    await expect(registerForEvent(await actor(s2.id), id)).rejects.toThrow(/full/);
    await expect(registerForEvent(outsider, id)).rejects.toThrow(/not found/i);
    await expect(setAttendance(college, id, [])).rejects.toThrow(/once the event starts/);

    await db.event.update({ where: { id }, data: { startsAt: new Date(Date.now() - 3600_000) } });
    const reg = await db.eventRegistration.findFirstOrThrow({ where: { eventId: id } });
    await setAttendance(college, id, [reg.id]);
    expect(await issueCertificates(college, id)).toBe(1);
    const pdf = await eventCertificatePdf(await actor(s1.id), reg.id);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    await expect(eventCertificatePdf(await actor(s2.id), reg.id)).rejects.toThrow(/not found/i);
  });
});

describe("Interview reminders (cron)", () => {
  it("sends exactly one reminder for interviews in the next 24h", async () => {
    const admin = await db.user.findFirstOrThrow({ where: { role: "SUPER_ADMIN" } });
    const company = await makeCompany(await actor(admin.id), "Remind Co", "hr@remind.test");
    const s = await makeStudent("Rem Inder", "rem@ev.test");
    const job = await createJob(company, jobInput({ questions: [] }), { publish: true });
    const r = await addUploadedResume(s, { key: "resumes/r.pdf", contentType: "application/pdf", size: 1, name: "r.pdf" });
    const app = await applyToJob(s, { jobId: job.id, resumeId: r.id, answers: {} });
    await moveStage(company, app.id, "SHORTLISTED");
    await scheduleInterview(company, { applicationId: app.id, round: "ROUND_1", scheduledAt: new Date(Date.now() + 5 * 3600_000), mode: "PHONE", panelistIds: [] });
    expect(await sendInterviewReminders()).toBe(1);
    expect(await sendInterviewReminders()).toBe(0);
    expect(await db.notification.count({ where: { userId: s.id, type: "interview.reminder" } })).toBe(1);
  });
});

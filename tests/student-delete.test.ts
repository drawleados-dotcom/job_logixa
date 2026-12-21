import { beforeAll, describe, expect, it } from "vitest";
import { MongoClient } from "mongodb";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { hashPassword } from "@/lib/auth/password";
import { deleteStudentAccount } from "@/lib/services/admin";
import { createJob, setJobStatus } from "@/lib/services/jobs";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { confirmInterview, createOffer, scheduleInterview, sendOffer } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { PASSWORD, actor, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let superAdmin: Actor, platformAdmin: Actor, company: Actor, priya: Actor, karan: Actor;
let priyaAppId: string, karanAppId: string;

/**
 * Every document that belongs to the given records, by collection: documents that mention one of
 * `ids`, then documents that mention those, and so on (an interview's panel and events, an offer's
 * events, …). The audit log is left out: it keeps its record on purpose.
 */
async function belongingTo(ids: string[]) {
  const client = await MongoClient.connect(process.env.DATABASE_URL!);
  try {
    const mongo = client.db();
    const docs: { collection: string; id: string; text: string }[] = [];
    for (const { name } of await mongo.listCollections().toArray()) {
      if (name === "AuditLog") continue;
      for (const doc of await mongo.collection(name).find().toArray()) docs.push({ collection: name, id: String(doc._id), text: JSON.stringify(doc) });
    }
    const known = new Set(ids);
    const hits = new Map<string, string>(); // doc id → collection
    for (let grew = true; grew;) {
      grew = false;
      for (const d of docs) {
        if (hits.has(d.id) || ![...known].some((id) => d.text.includes(id))) continue;
        hits.set(d.id, d.collection);
        known.add(d.id);
        grew = true;
      }
    }
    const byCollection: Record<string, number> = {};
    for (const c of hits.values()) byCollection[c] = (byCollection[c] ?? 0) + 1;
    return byCollection;
  } finally {
    await client.close();
  }
}

beforeAll(async () => {
  await resetDb();
  superAdmin = await makeAdmin();
  const pa = await db.user.create({ data: { email: "ops@test.local", name: "Ops Admin", role: "PLATFORM_ADMIN", passwordHash: await hashPassword(PASSWORD), emailVerifiedAt: new Date(), onboardedAt: new Date() } });
  platformAdmin = await actor(pa.id);
  company = await makeCompany(superAdmin, "Nimbus Labs", "hr@nimbus.test");
  priya = await makeStudent("Priya Sharma", "priya@student.test");
  karan = await makeStudent("Karan Mehta", "karan@student.test");

  const job = await createJob(company, jobInput());
  await setJobStatus(company, job.id, "PUBLISHED");
  const apply = async (s: Actor, key: string) => {
    const r = await addUploadedResume(s, { key, contentType: "application/pdf", size: 10, name: "cv.pdf" });
    const questions = await db.screeningQuestion.findMany({ where: { jobId: job.id } });
    return (await applyToJob(s, { jobId: job.id, resumeId: r.id, answers: Object.fromEntries(questions.map((q) => [q.id, "Yes"])) })).id;
  };
  priyaAppId = await apply(priya, "resumes/test/priya.pdf");
  karanAppId = await apply(karan, "resumes/test/karan.pdf");

  // Priya: interview, then an offer (stage history, panel, events, offer events, notifications, emails)
  const iv = await scheduleInterview(company, { applicationId: priyaAppId, round: "ROUND_1", scheduledAt: future(2), durationMinutes: 30, mode: "ONLINE", meetingLink: "https://meet.example.com/x", panelistIds: [company.id] });
  await confirmInterview(priya, iv.id);
  await moveStage(company, priyaAppId, "SELECTED");
  const offer = await createOffer(company, { applicationId: priyaAppId, title: "Frontend Engineer", salary: 900000, currency: "INR", joiningDate: future(30) });
  await sendOffer(company, offer.id);
});

describe("Admin: delete a student account", () => {
  it("is for admins only, for student accounts only, and needs the admin's own password", async () => {
    await expect(deleteStudentAccount(company, priya.id, PASSWORD)).rejects.toThrow(/Admin access required/);
    await expect(deleteStudentAccount(karan, priya.id, PASSWORD)).rejects.toThrow(/Admin access required/);
    await expect(deleteStudentAccount(platformAdmin, company.id, PASSWORD)).rejects.toThrow(/Only student accounts/);
    await expect(deleteStudentAccount(platformAdmin, superAdmin.id, PASSWORD)).rejects.toThrow(/Only student accounts/);
    for (const wrong of ["", priya.email, "DELETE", PASSWORD.toLowerCase(), ` ${PASSWORD}`]) await expect(deleteStudentAccount(platformAdmin, priya.id, wrong)).rejects.toThrow(/password/i);
    expect(await db.user.count({ where: { id: priya.id } })).toBe(1);
  });

  it("removes everything about the student and leaves other students and the employer alone", async () => {
    const profileId = priya.studentId!;
    const before = await belongingTo([priya.id, profileId]);
    // The fixture really did create data across the collections the delete has to reach
    expect(Object.keys(before)).toEqual(expect.arrayContaining(["User", "StudentProfile", "Resume", "Application", "ApplicationStageHistory", "Interview", "InterviewPanelist", "InterviewEvent", "Offer", "OfferEvent", "Notification"]));
    expect(await db.emailOutbox.count({ where: { to: priya.email } })).toBeGreaterThan(0);
    expect(await db.emailOutbox.count({ where: { channel: "SMS", to: priya.phone! } })).toBeGreaterThan(0);

    await deleteStudentAccount(platformAdmin, priya.id, PASSWORD);

    expect(await belongingTo([priya.id, profileId, priyaAppId])).toEqual({});
    expect(await db.emailOutbox.count({ where: { to: { in: [priya.email, priya.phone!] } } })).toBe(0);

    // Karan, his application and the company's job and team are untouched
    expect(await db.application.findUnique({ where: { id: karanAppId } })).not.toBeNull();
    expect(await db.user.findUnique({ where: { id: karan.id } })).not.toBeNull();
    expect(await db.emailOutbox.count({ where: { to: karan.email } })).toBeGreaterThan(0);
    expect(await db.user.findUnique({ where: { id: company.id } })).not.toBeNull();
    expect(await db.job.count()).toBe(1);

    // Who deleted whom stays in the audit log
    expect(await db.auditLog.findFirst({ where: { action: "admin.student_deleted", entityId: priya.id } })).toMatchObject({
      actorId: platformAdmin.id, meta: { email: "priya@student.test", name: "Priya Sharma", applications: 1, offers: 1 },
    });
  });

  it("works for a Super Admin too", async () => {
    await deleteStudentAccount(superAdmin, karan.id, PASSWORD);
    expect(await db.user.findUnique({ where: { id: karan.id } })).toBeNull();
    expect(await db.application.count()).toBe(0);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { fillCreate } from "@/lib/db-normalize";
import type { Actor } from "@/lib/auth/actor";
import { createJob, duplicateJob, setJobStatus, updateJob } from "@/lib/services/jobs";
import { applyToJob, moveStage, withdrawApplication } from "@/lib/services/applications";
import { addUploadedResume } from "@/lib/services/student";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, company: Actor, student: Actor;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  company = await makeCompany(admin, "Mongo Corp", "hr@mongo.test");
  student = await makeStudent("Asha Nair", "asha@student.test");
});

describe("MongoDB data layer", () => {
  it("stores explicit nulls for omitted optional fields, so `{ field: null }` filters match", async () => {
    const job = await createJob(company, jobInput());
    const raw = (await db.job.findRaw({ filter: { _id: job.id } })) as unknown as Record<string, unknown>[];
    expect(raw[0]).toHaveProperty("driveId", null);
    expect(raw[0]).toHaveProperty("deadline", null);
    expect(await db.job.count({ where: { id: job.id, driveId: null } })).toBe(1);
    // nested creates are filled too (subscription created together with the organization)
    const sub = (await db.subscription.findRaw({ filter: { orgId: company.org!.id } })) as unknown as Record<string, unknown>[];
    expect(sub[0]).toHaveProperty("renewsAt", null);
  });

  it("does not add FK fields that a nested write supplies implicitly", () => {
    const data = fillCreate("Organization", { type: "COMPANY", name: "X", slug: "x", subscription: { create: { plan: "FREE" } } }) as Record<string, any>;
    expect(data.subscription.create).not.toHaveProperty("orgId");
    expect(data.subscription.create).toHaveProperty("renewsAt", null);
    expect(data).toHaveProperty("logoKey", null);
    expect(data).not.toHaveProperty("id");
  });

  it("allows many documents without an optional unique value but rejects duplicates when set", async () => {
    await db.user.create({ data: { email: "x1@mongo.test", name: "X1", role: "STUDENT" } });
    await db.user.create({ data: { email: "x2@mongo.test", name: "X2", role: "STUDENT" } });
    await db.user.create({ data: { email: "x3@mongo.test", name: "X3", role: "STUDENT", externalAuthId: "ext-1" } });
    await expect(db.user.create({ data: { email: "x4@mongo.test", name: "X4", role: "STUDENT", externalAuthId: "ext-1" } })).rejects.toMatchObject({ code: "P2002" });
  });

  it("keeps only one active application per job, but allows re-applying after withdrawal", async () => {
    const job = await createJob(company, jobInput({ questions: [] }));
    await setJobStatus(company, job.id, "PUBLISHED");
    const resume = await addUploadedResume(student, { key: "resumes/test/asha.pdf", contentType: "application/pdf", size: 10, name: "asha.pdf" });
    const first = await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} });
    // A second document with the same active key is rejected by the unique index (race / double submit)
    await expect(db.application.create({ data: { jobId: job.id, studentId: student.studentId!, activeKey: first.activeKey } })).rejects.toMatchObject({ code: "P2002" });
    await withdrawApplication(student, first.id);
    expect((await db.application.findUniqueOrThrow({ where: { id: first.id } })).activeKey).toBe(`closed:${first.id}`);
    const second = await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} });
    expect(second.activeKey).toBe(`${job.id}:${student.studentId}`);
    // Un-rejecting is refused while another application for the same job is active
    await moveStage(company, second.id, "REJECTED");
    const third = await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} });
    await expect(moveStage(company, second.id, "SCREENING")).rejects.toThrow(/another active application/);
    expect((await db.application.findUniqueOrThrow({ where: { id: third.id } })).stage).toBe("NEW");
  });

  it("documents that lt/lte also match nulls on MongoDB (queries must add not: null)", async () => {
    const past = new Date(Date.now() - 86400_000);
    const j = await createJob(company, jobInput({ questions: [] }));
    expect(await db.job.count({ where: { id: j.id, deadline: { lt: new Date() } } })).toBe(1); // null deadline matched!
    expect(await db.job.count({ where: { id: j.id, deadline: { lt: new Date(), not: null } } })).toBe(0);
    await db.job.update({ where: { id: j.id }, data: { deadline: past } });
    expect(await db.job.count({ where: { id: j.id, deadline: { lt: new Date(), not: null } } })).toBe(1);
  });

  it("allows only one default resume per student", async () => {
    const r = await db.resume.findFirstOrThrow({ where: { studentId: student.studentId!, isDefault: true } });
    await expect(db.resume.create({ data: { studentId: student.studentId!, name: "dup", fileKey: "k", mimeType: "application/pdf", size: 1, isDefault: true } })).rejects.toMatchObject({ code: "P2002" });
    expect(r.isDefault).toBe(true);
  });
  it("saves a duplicated job that has no screening questions (empty createMany is a no-op)", async () => {
    const job = await createJob(company, jobInput({ requisitionId: "REQ-1", collegeRestriction: "NO_COLLEGE_APPLICANTS", questions: [] }));
    const copy = await duplicateJob(company, job.id);
    await updateJob(company, copy.id, jobInput({ requisitionId: "REQ-2", experienceMin: 2, collegeRestriction: "NO_COLLEGE_APPLICANTS", questions: [] }));
    expect(await db.job.findUniqueOrThrow({ where: { id: copy.id } })).toMatchObject({ requisitionId: "REQ-2", experienceMin: 2 });
    expect(await db.screeningQuestion.count({ where: { jobId: copy.id } })).toBe(0);
  });
});

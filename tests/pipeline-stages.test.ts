import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob } from "@/lib/services/jobs";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { scheduleInterview } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { getStageSettings, updateStageSettings } from "@/lib/services/pipeline";
import { EDITABLE_STAGES } from "@/lib/pipeline";
import { STAGE_LABEL } from "@/lib/constants";
import { actor, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let owner: Actor, recruiter: Actor, student: Actor, appId: string;
const all = (over: Record<string, { label?: string; enabled?: boolean }> = {}) =>
  ({ stages: EDITABLE_STAGES.map((stage) => ({ stage, label: over[stage]?.label ?? STAGE_LABEL[stage], enabled: over[stage]?.enabled ?? true })) });

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  owner = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  const u = await db.user.create({ data: { email: "rec@nimbus.test", name: "Ravi Recruiter", role: "COMPANY", emailVerifiedAt: new Date(), onboardedAt: new Date() } });
  await db.orgMember.create({ data: { orgId: owner.org!.id, userId: u.id, role: "RECRUITER" } });
  recruiter = await actor(u.id);
  student = await makeStudent("Priya Sharma", "priya@student.test");
  const job = await createJob(owner, { ...jobInput(), questions: [] }, { publish: true });
  const resume = await addUploadedResume(student, { key: "resumes/test/priya.pdf", contentType: "application/pdf", size: 1234, name: "priya.pdf" });
  appId = (await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} })).id;
});

describe("Company hiring stages", () => {
  it("uses every stage with its default name until the owner changes them", async () => {
    const s = await getStageSettings(owner.org!.id);
    expect(s.labels.SCREENING).toBe("Screening");
    expect(s.enabled).toContain("INTERVIEW_2");
  });

  it("lets only the owner change them", async () => {
    await expect(updateStageSettings(recruiter, all({ SCREENING: { enabled: false } }))).rejects.toThrow();
    await expect(updateStageSettings(student, all())).rejects.toThrow();
  });

  it("turns stages off and renames them, keeping the stages the hiring flow needs", async () => {
    const s = await updateStageSettings(owner, all({
      SCREENING: { label: "Phone screen" }, INTERVIEW_1: { label: "Technical round" },
      INTERVIEW_2: { enabled: false }, ASSESSMENT: { enabled: false },
      HIRED: { enabled: false, label: "Joined" }, // locked: stays on, the new name still applies
    }));
    expect(s.labels).toMatchObject({ SCREENING: "Phone screen", INTERVIEW_1: "Technical round", HIRED: "Joined", NEW: "New Application" });
    expect(s.enabled).not.toContain("INTERVIEW_2");
    expect(s.enabled).not.toContain("ASSESSMENT");
    expect(s.enabled).toContain("HIRED");
    expect(await getStageSettings(owner.org!.id)).toEqual(s);
  });

  it("rejects two stages with the same name", async () => {
    await expect(updateStageSettings(owner, all({ SCREENING: { label: "Review" }, SHORTLISTED: { label: "review" } }))).rejects.toThrow(/different name/);
  });

  it("does not move candidates into a stage that is turned off", async () => {
    await updateStageSettings(owner, all({ INTERVIEW_2: { enabled: false }, ASSESSMENT: { enabled: false } }));
    await expect(moveStage(recruiter, appId, "INTERVIEW_2")).rejects.toThrow(/turned off/);
    await moveStage(recruiter, appId, "SHORTLISTED");
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("SHORTLISTED");
  });

  it("still schedules an interview for a turned-off stage, without moving the candidate there", async () => {
    await scheduleInterview(owner, { applicationId: appId, round: "ASSESSMENT", scheduledAt: future(2), durationMinutes: 30, mode: "ONSITE", venue: "Office", panelistIds: [] });
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("SHORTLISTED");
    await scheduleInterview(owner, { applicationId: appId, round: "ROUND_1", scheduledAt: future(4), durationMinutes: 30, mode: "ONSITE", venue: "Office", panelistIds: [] });
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("INTERVIEW_1");
  });
});

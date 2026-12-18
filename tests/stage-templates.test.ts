import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob } from "@/lib/services/jobs";
import { applyToJob, bulkMoveStage, listPipeline, moveStage, pipelineStageCounts } from "@/lib/services/applications";
import { createOffer, hireCandidate, respondToOffer, scheduleInterview, sendOffer } from "@/lib/services/hiring";
import { addUploadedResume } from "@/lib/services/student";
import { getStageSettings, updateStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates, resetStageTemplate, saveStageTemplate } from "@/lib/services/stage-messages";
import { getThread } from "@/lib/services/inbox";
import { EDITABLE_STAGES, customTarget } from "@/lib/pipeline";
import { STAGE_LABEL } from "@/lib/constants";
import { actor, future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

const pdf = (name: string) => new File([Buffer.from("%PDF-1.4\nbrief")], name, { type: "application/pdf" });
const builtIns = EDITABLE_STAGES.map((stage) => ({ stage, label: STAGE_LABEL[stage], enabled: true }));

let owner: Actor, recruiter: Actor, priya: Actor, arjun: Actor, jobId: string;
const apps: Record<string, string> = {};
const appOf = (id: string) => db.application.findUniqueOrThrow({ where: { id } });

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  owner = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  const u = await db.user.create({ data: { email: "rec@nimbus.test", name: "Ravi Recruiter", role: "COMPANY", emailVerifiedAt: new Date(), onboardedAt: new Date() } });
  await db.orgMember.create({ data: { orgId: owner.org!.id, userId: u.id, role: "RECRUITER" } });
  recruiter = await actor(u.id);
  priya = await makeStudent("Priya Sharma", "priya@student.test");
  arjun = await makeStudent("Arjun Patel", "arjun@student.test");
  jobId = (await createJob(owner, { ...jobInput({ title: "Frontend Engineer" }), questions: [] }, { publish: true })).id;
  for (const [k, s] of [["priya", priya], ["arjun", arjun]] as const) {
    const r = await addUploadedResume(s, { key: `resumes/${k}.pdf`, contentType: "application/pdf", size: 10, name: `${k}.pdf` });
    apps[k] = (await applyToJob(s, { jobId, resumeId: r.id, answers: {} })).id;
  }
});

describe("Stages a company adds", () => {
  let gd: string;

  it("lets the owner add a stage after another one", async () => {
    await expect(updateStageSettings(recruiter, { stages: builtIns, custom: [{ label: "Group discussion", after: "SHORTLISTED", enabled: true }] })).rejects.toThrow();
    const s = await updateStageSettings(owner, { stages: builtIns, custom: [{ label: "Group discussion", after: "SHORTLISTED", enabled: true }] });
    expect(s.custom).toMatchObject([{ label: "Group discussion", after: "SHORTLISTED", enabled: true }]);
    gd = s.custom[0]!.key;
    await expect(updateStageSettings(owner, { stages: builtIns, custom: [{ label: "screening", after: "NEW", enabled: true }] })).rejects.toThrow(/different name/);
  });

  it("moves candidates into it, counting as the stage it follows", async () => {
    await moveStage(recruiter, apps.priya!, "SHORTLISTED");
    await moveStage(recruiter, apps.priya!, customTarget(gd));
    expect(await appOf(apps.priya!)).toMatchObject({ stage: "SHORTLISTED", customStage: gd });
    const h = await db.applicationStageHistory.findFirstOrThrow({ where: { applicationId: apps.priya! }, orderBy: { createdAt: "desc" } });
    expect(h).toMatchObject({ fromStage: "SHORTLISTED", toStage: "SHORTLISTED", toCustomLabel: "Group discussion" });
    expect((await listPipeline(recruiter, { stage: customTarget(gd) })).items.map((a) => a.id)).toEqual([apps.priya]);
    // The candidates page's stage tabs: each candidate is counted once, in the stage they are in.
    expect((await listPipeline(recruiter, { stage: "SHORTLISTED" })).items).toEqual([]);
    await moveStage(recruiter, apps.arjun!, "SCREENING");
    expect(await pipelineStageCounts(recruiter, { stage: "SHORTLISTED" })).toEqual({ all: 2, SCREENING: 1, [customTarget(gd)]: 1 });
    // Search: by name, by skill, by job title.
    expect(await pipelineStageCounts(recruiter, { q: "arjun" })).toEqual({ all: 1, SCREENING: 1 });
    expect((await listPipeline(recruiter, { q: "TypeScript" })).total).toBe(2);
    expect((await listPipeline(recruiter, { q: "frontend" })).total).toBe(2);
    expect((await listPipeline(recruiter, { q: "nobody-matches" })).total).toBe(0);
    await expect(moveStage(recruiter, apps.priya!, customTarget(gd))).rejects.toThrow(/already in this stage/);
  });

  it("can't be removed while someone is in it", async () => {
    await expect(updateStageSettings(owner, { stages: builtIns, custom: [] })).rejects.toThrow(/1 candidate is in Group discussion/);
  });

  it("is left when the candidate moves on, including by scheduling an interview", async () => {
    await scheduleInterview(owner, { applicationId: apps.priya!, round: "ROUND_1", scheduledAt: future(3), durationMinutes: 30, mode: "ONSITE", venue: "Office", panelistIds: [] });
    expect(await appOf(apps.priya!)).toMatchObject({ stage: "INTERVIEW_1", customStage: null });
    expect(await pipelineStageCounts(recruiter, {})).toEqual({ all: 2, SCREENING: 1, INTERVIEW_1: 1 });
    expect((await listPipeline(recruiter, { stage: "INTERVIEW_1" })).items.map((a) => a.id)).toEqual([apps.priya]);
    const s = await updateStageSettings(owner, { stages: builtIns, custom: [] });
    expect(s.custom).toEqual([]);
    expect((await getStageSettings(owner.org!.id)).custom).toEqual([]);
  });
});

describe("Stage message templates", () => {
  it("starts from the default wording", async () => {
    const t = await getStageTemplates(owner.org!.id);
    expect(t.SHORTLISTED).toMatchObject({ saved: false, linkUrl: null, document: null });
    expect(t.SHORTLISTED.body).toContain("{{candidateName}}");
  });

  it("needs a link or a document for assessment and interview messages", async () => {
    await expect(saveStageTemplate(recruiter, "ASSESSMENT", { body: "Please take the test." })).rejects.toThrow(/link or a document/);
    await expect(saveStageTemplate(recruiter, "ASSESSMENT", { body: "Test", linkUrl: "not a link" })).rejects.toThrow(/https/);
    await saveStageTemplate(recruiter, "ASSESSMENT", { body: "Hi {{candidateName}}, please take the {{jobTitle}} test.", linkUrl: "https://tests.example.com/fe", linkLabel: "Start test", file: pdf("brief.pdf") });
    const t = (await getStageTemplates(owner.org!.id)).ASSESSMENT;
    expect(t).toMatchObject({ saved: true, linkUrl: "https://tests.example.com/fe", linkLabel: "Start test", document: { name: "brief.pdf" } });
    // The link alone is enough once the document is removed
    await saveStageTemplate(recruiter, "INTERVIEW", { body: "Interview", linkUrl: "https://meet.example.com/x" });
    await saveStageTemplate(recruiter, "INTERVIEW", { body: "Interview", linkUrl: "https://meet.example.com/x", removeDocument: true });
  });

  it("keeps shortlisted and rejected messages to text only", async () => {
    await saveStageTemplate(recruiter, "SHORTLISTED", { body: "Well done {{candidateName}}!", linkUrl: "https://x.example.com", file: pdf("x.pdf") });
    expect((await getStageTemplates(owner.org!.id)).SHORTLISTED).toMatchObject({ body: "Well done {{candidateName}}!", linkUrl: null, document: null });
    await resetStageTemplate(recruiter, "SHORTLISTED");
    expect((await getStageTemplates(owner.org!.id)).SHORTLISTED.saved).toBe(false);
  });

  it("sends the message to the candidate's Inbox when moving them", async () => {
    await moveStage(recruiter, apps.arjun!, "SHORTLISTED", "strong portfolio", { body: "Congratulations Arjun, you're shortlisted!" });
    const m = await db.applicationMessage.findFirstOrThrow({ where: { applicationId: apps.arjun! } });
    expect(m).toMatchObject({ fromCompany: true, body: "Congratulations Arjun, you're shortlisted!", linkUrl: null });
    const n = await db.notification.findFirstOrThrow({ where: { userId: arjun.id, type: "application.message" }, orderBy: { createdAt: "desc" } });
    expect(n.title).toBe("Frontend Engineer: Shortlisted");
  });

  it("refuses an assessment message without a link or document, and doesn't move the candidate", async () => {
    await expect(moveStage(recruiter, apps.arjun!, "ASSESSMENT", undefined, { body: "Take the test", useTemplateDocument: false })).rejects.toThrow(/link or a document/);
    expect((await appOf(apps.arjun!)).stage).toBe("SHORTLISTED");
  });

  it("sends the template's link and document, and documents added when sending", async () => {
    await moveStage(recruiter, apps.arjun!, "ASSESSMENT", undefined, { body: "Take the test", linkUrl: "https://tests.example.com/fe", linkLabel: "Start test", useTemplateDocument: true, files: [pdf("rules.pdf")] });
    const m = await db.applicationMessage.findFirstOrThrow({ where: { applicationId: apps.arjun! }, orderBy: { createdAt: "desc" } });
    expect(m).toMatchObject({ body: "Take the test", linkUrl: "https://tests.example.com/fe", linkLabel: "Start test" });
    expect(m.attachments.map((a) => a.name)).toEqual(["brief.pdf", "rules.pdf"]);
    const thread = await getThread(arjun, apps.arjun!);
    const last = thread.thread.items.at(-1)!;
    expect(last).toMatchObject({ kind: "message", link: { url: "https://tests.example.com/fe", label: "Start test" } });
  });

  it("fills in the saved template for a group move", async () => {
    await moveStage(recruiter, apps.arjun!, "SCREENING");
    const r = await bulkMoveStage(recruiter, [apps.arjun!], "ASSESSMENT", { sendTemplate: true });
    expect(r).toMatchObject({ moved: 1, failed: [] });
    const m = await db.applicationMessage.findFirstOrThrow({ where: { applicationId: apps.arjun! }, orderBy: { createdAt: "desc" } });
    expect(m.body).toBe("Hi Arjun Patel, please take the Frontend Engineer test.");
    expect(m.attachments.map((a) => a.name)).toEqual(["brief.pdf"]);
    expect(m.linkUrl).toBe("https://tests.example.com/fe");
  });

  it("congratulates a selected candidate and welcomes a hired one", async () => {
    const id = apps.priya!;
    const sent = () => db.applicationMessage.findMany({ where: { applicationId: id }, orderBy: { createdAt: "asc" } });
    await moveStage(recruiter, id, "SELECTED", undefined, { fromTemplate: true });
    expect((await sent()).at(-1)!.body).toMatch(/^Hi Priya Sharma,\n\nCongratulations! You have been selected for the Frontend Engineer role at Nimbus Labs\./);
    const offer = await createOffer(owner, { applicationId: id, title: "Frontend Engineer", salary: 1000000, currency: "INR", joiningDate: future(30) });
    await sendOffer(owner, offer.id);
    await respondToOffer(priya, offer.id, true);
    // An empty message stops the hiring too
    await expect(hireCandidate(recruiter, id, undefined, { body: " " })).rejects.toThrow(/Write the message/);
    expect((await appOf(id)).stage).toBe("OFFER_RELEASED");
    await saveStageTemplate(recruiter, "HIRED", { body: "Welcome to {{companyName}}, {{candidateName}}!", linkUrl: "https://x.example.com" });
    expect((await getStageTemplates(owner.org!.id)).HIRED).toMatchObject({ saved: true, linkUrl: null });
    await hireCandidate(recruiter, id, undefined, { fromTemplate: true });
    expect((await appOf(id)).stage).toBe("HIRED");
    expect((await sent()).at(-1)).toMatchObject({ fromCompany: true, body: "Welcome to Nimbus Labs, Priya Sharma!" });
    const n = await db.notification.findFirstOrThrow({ where: { userId: priya.id, type: "application.message" }, orderBy: { createdAt: "desc" } });
    expect(n.title).toBe("Frontend Engineer: Hired");
  });

  it("has no message for a stage the company added", async () => {
    const s = await updateStageSettings(owner, { stages: builtIns, custom: [{ label: "Coding round", after: "ASSESSMENT", enabled: true }] });
    await expect(moveStage(recruiter, apps.arjun!, customTarget(s.custom[0]!.key), undefined, { body: "Hi" })).rejects.toThrow(/no message/);
  });
});

describe("Inbox status for an assessment", () => {
  it("reads Assessment to the student, not Interview scheduled", async () => {
    const thread = await getThread(arjun, apps.arjun!);
    const statuses = thread.thread.items.filter((i) => i.kind === "status").map((i) => (i as { label: string }).label);
    expect(statuses).toContain("Assessment");
    expect(statuses).not.toContain("Interview scheduled");
  });
});

describe("Offer Released and Hired by hand", () => {
  it("moves the candidate with the stage's message, without an offer record", async () => {
    const id = apps.arjun!;
    const last = () => db.applicationMessage.findFirstOrThrow({ where: { applicationId: id }, orderBy: { createdAt: "desc" } });
    await moveStage(recruiter, id, "OFFER_RELEASED", undefined, { fromTemplate: true });
    expect((await appOf(id)).stage).toBe("OFFER_RELEASED");
    expect((await last()).body).toMatch(/^Hi Arjun Patel,\n\nWe're pleased to offer you the Frontend Engineer role at Nimbus Labs!/);
    await moveStage(recruiter, id, "HIRED", undefined, { body: "Welcome aboard, Arjun!" });
    expect(await appOf(id)).toMatchObject({ stage: "HIRED" });
    expect((await last()).body).toBe("Welcome aboard, Arjun!");
    await expect(moveStage(recruiter, id, "SELECTED")).rejects.toThrow(/cannot be moved/);
  });
});

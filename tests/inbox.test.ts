import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { applyToJob, moveStage, withdrawApplication } from "@/lib/services/applications";
import { getThread, inboxUnreadCount, listInbox, sendMessage } from "@/lib/services/inbox";
import { storage } from "@/lib/storage";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, otherCompany: Actor, student: Actor, otherStudent: Actor;
let appId: string;

const pdf = (name: string, extra = "") => new File([Buffer.from(`%PDF-1.4\n${extra}`)], name, { type: "application/pdf" });
const items = async (a: Actor) => (await getThread(a, appId)).thread.items;

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  otherCompany = await makeCompany(admin, "Orbit Fintech", "hr@orbit.test");
  student = await makeStudent("Priya Sharma", "priya@student.test");
  otherStudent = await makeStudent("Rahul Verma", "rahul@student.test");
  const job = await createJob(company, { ...jobInput(), questions: [] }, { publish: true });
  const resume = await addUploadedResume(student, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
  appId = (await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} })).id;
});

describe("Inbox", () => {
  it("starts every application's conversation with its status, nothing unread", async () => {
    const [thread] = await listInbox(student);
    expect(thread).toMatchObject({ id: appId, title: "Frontend Engineer", subtitle: "Nimbus Labs", preview: "Status: Applied", unread: false });
    expect(await items(student)).toMatchObject([{ kind: "status", label: "Applied" }]);
    // Recruiters list only conversations someone has written in.
    expect(await listInbox(company)).toEqual([]);
  });

  it("shows the recruiter's stage changes to the student as unread status updates", async () => {
    await moveStage(company, appId, "SCREENING", "Strong React portfolio");
    expect(await inboxUnreadCount(student)).toBe(1);
    const thread = await getThread(student, appId);
    expect(thread.wasUnread).toBe(true);
    // Student-friendly name, and no internal note
    expect(thread.thread.items.at(-1)).toMatchObject({ kind: "status", label: "Under Review", note: null });
    expect(await inboxUnreadCount(student)).toBe(0);
    // Recruiters see the ATS stage and their note
    expect((await items(company)).at(-1)).toMatchObject({ kind: "status", label: "Screening", note: "Strong React portfolio" });
  });

  it("lets the recruiter write with documents, and the student reply with documents", async () => {
    await sendMessage(company, appId, "Please send your latest mark sheet and ID proof.", [pdf("assessment-brief.pdf")]);
    expect(await inboxUnreadCount(student)).toBe(1);
    const [listed] = await listInbox(student);
    expect(listed).toMatchObject({ unread: true, preview: "Please send your latest mark sheet and ID proof." });
    const note = await db.notification.findFirstOrThrow({ where: { userId: student.id, type: "application.message" } });
    expect(note).toMatchObject({ title: "New message from Nimbus Labs", link: `/student/inbox/${appId}` });

    await getThread(student, appId);
    await sendMessage(student, appId, "", [pdf("marksheet.pdf"), pdf("id-proof.pdf")]);
    expect(await inboxUnreadCount(company)).toBe(1);
    expect(await listInbox(company)).toMatchObject([{ id: appId, title: "Priya Sharma", subtitle: "Frontend Engineer", preview: "2 documents", unread: true }]);

    const thread = await items(company);
    const [fromCompany, fromStudent] = thread.filter((i) => i.kind === "message");
    expect(fromCompany).toMatchObject({ mine: true, author: "You", body: "Please send your latest mark sheet and ID proof." });
    expect(fromStudent).toMatchObject({ mine: false, author: "Priya Sharma", body: "" });
    if (fromStudent?.kind !== "message") throw new Error("expected a message");
    expect(fromStudent.attachments.map((a) => a.name)).toEqual(["marksheet.pdf", "id-proof.pdf"]);
    // The documents are stored privately and can be read back.
    expect((await storage().get(fromStudent.attachments[0]!.key)).subarray(0, 4).toString()).toBe("%PDF");
    expect(await inboxUnreadCount(company)).toBe(0);
    // The student sees who wrote, and for which company
    const recruiter = (await db.user.findUniqueOrThrow({ where: { id: company.id } })).name;
    expect((await items(student)).find((i) => i.kind === "message")).toMatchObject({ mine: false, author: `${recruiter} · Nimbus Labs` });
  });

  it("rejects empty messages and files that aren't documents", async () => {
    await expect(sendMessage(student, appId, "   ")).rejects.toThrow(/Write a message or attach a document/);
    await expect(sendMessage(student, appId, "", [new File([Buffer.from("MZ...")], "setup.exe")])).rejects.toThrow(/Unsupported file type/);
    await expect(sendMessage(student, appId, "", [new File([Buffer.from("not a pdf")], "fake.pdf")])).rejects.toThrow(/does not match/);
    await expect(sendMessage(student, appId, "x", Array.from({ length: 6 }, (_, i) => pdf(`d${i}.pdf`)))).rejects.toThrow(/up to 5/);
  });

  it("keeps conversations private to the student and the company", async () => {
    await expect(getThread(otherStudent, appId)).rejects.toThrow(/not found/i);
    await expect(sendMessage(otherStudent, appId, "hi")).rejects.toThrow(/not found/i);
    await expect(getThread(otherCompany, appId)).rejects.toThrow(/not found/i);
    await expect(sendMessage(otherCompany, appId, "hi")).rejects.toThrow(/not found/i);
    expect(await listInbox(otherCompany)).toEqual([]);
    expect(await listInbox(otherStudent)).toEqual([]);
  });

  it("doesn't flag the student's own withdrawal as new for them", async () => {
    await getThread(student, appId);
    await withdrawApplication(student, appId, "Accepted another offer");
    expect(await inboxUnreadCount(student)).toBe(0);
    expect((await items(student)).at(-1)).toMatchObject({ kind: "status", label: "Withdrawn" });
  });
});

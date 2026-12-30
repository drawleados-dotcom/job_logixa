import { beforeAll, describe, expect, it } from "vitest";
import { dayKey } from "@/lib/calendar-days";
import { db } from "@/lib/db";
import { openOffers } from "@/lib/services/career";
import type { Actor } from "@/lib/auth/actor";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { applyToJob, moveStage, withdrawApplication } from "@/lib/services/applications";
import { getThread, inboxUnreadCount, listInbox, sendMessage } from "@/lib/services/inbox";
import { createOffer, requestOfferClarification, respondOfferClarification, respondToOffer, sendOffer, setOfferLetter, withdrawOffer } from "@/lib/services/hiring";
import { storage } from "@/lib/storage";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, otherCompany: Actor, student: Actor, otherStudent: Actor;
let appId: string;

const future = (days: number) => new Date(Date.now() + days * 86400_000);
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
    expect(thread).toMatchObject({ id: appId, title: "Frontend Engineer", subtitle: "Nimbus Labs", preview: "Status: Application submitted", unread: false });
    expect(await items(student)).toMatchObject([{ kind: "status", label: "Application submitted" }]);
    // Recruiters list only conversations someone has written in.
    expect(await listInbox(company)).toEqual([]);
  });

  it("shows the recruiter's stage changes to the student as unread status updates", async () => {
    await moveStage(company, appId, "SCREENING", "Strong React portfolio");
    expect(await inboxUnreadCount(student)).toBe(1);
    const thread = await getThread(student, appId);
    expect(thread.wasUnread).toBe(true);
    // Student-friendly name, and no internal note
    expect(thread.thread.items.at(-1)).toMatchObject({ kind: "status", label: "Under review", note: null });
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
    expect(note).toMatchObject({ title: "New message from Nimbus Labs", link: `/student/applications/${appId}#messages` });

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

  it("shows a sent offer with its terms and letter, questions about it, and the student's decision", async () => {
    const job = await db.job.findFirstOrThrow({ where: { org: { name: "Nimbus Labs" } } });
    const resume = await addUploadedResume(otherStudent, { key: "resumes/r.pdf", contentType: "application/pdf", size: 1, name: "r.pdf" });
    const id = (await applyToJob(otherStudent, { jobId: job.id, resumeId: resume.id, answers: {} })).id;
    const thread = async (a: Actor) => (await getThread(a, id)).thread.items;
    await moveStage(company, id, "SELECTED");

    // A draft, and a withdrawn draft, stay with the recruiters.
    const draft = await createOffer(company, { applicationId: id, title: "Frontend Engineer", salary: 1000000, currency: "INR", joiningDate: future(30) });
    await withdrawOffer(company, draft.id);
    const offer = await createOffer(company, { applicationId: id, title: "Frontend Engineer", salary: 1200000, currency: "INR", bonus: 50000, joiningDate: future(30), expiresAt: future(7) });
    await setOfferLetter(company, offer.id, "offers/letter.pdf");
    await getThread(otherStudent, id);
    expect((await thread(otherStudent)).filter((i) => i.kind === "offer" || (i.kind === "status" && i.event))).toEqual([]);

    await sendOffer(company, offer.id);
    expect(await inboxUnreadCount(otherStudent)).toBe(1);
    expect((await listInbox(otherStudent))[0]).toMatchObject({ id, unread: true });
    expect((await listInbox(otherStudent))[0]!.preview).toMatch(/^Offer sent: Frontend Engineer · /);
    const card = (await thread(otherStudent)).find((i) => i.kind === "offer");
    expect(card).toMatchObject({ mine: false, author: expect.stringContaining("· Nimbus Labs"), version: 2, letterKey: "offers/letter.pdf", respond: true, expired: false, perMonth: false, terms: { title: "Frontend Engineer", salary: 1200000, bonus: 50000 } });
    // The recruiter's inbox now lists the conversation too.
    expect((await listInbox(company)).find((t) => t.id === id)).toMatchObject({ preview: expect.stringMatching(/^You: Offer sent/) });

    await requestOfferClarification(otherStudent, offer.id, "Is relocation support included?");
    expect((await listInbox(company)).find((t) => t.id === id)).toMatchObject({ unread: true, preview: "Question about the offer: Is relocation support included?" });
    await respondOfferClarification(company, offer.id, "Yes, up to one month's salary.");

    // It can be answered until the end of the "Respond by" day in India, and not the day after.
    const respondBy = (daysAgo: number) => db.offer.update({ where: { id: offer.id }, data: { expiresAt: new Date(+new Date(dayKey(new Date())) - daysAgo * 86400_000) } });
    const shown = async () => [(await thread(otherStudent)).find((i) => i.kind === "offer"), (await openOffers(otherStudent.studentId!)).length];
    await respondBy(1);
    await expect(respondToOffer(otherStudent, offer.id, true)).rejects.toThrow(/expired/);
    expect(await shown()).toMatchObject([{ respond: false, expired: true }, 0]);
    await respondBy(0);
    expect(await shown()).toMatchObject([{ respond: true, expired: false }, 1]);
    await respondToOffer(otherStudent, offer.id, true);

    const seen = await thread(otherStudent);
    expect(seen.filter((i) => i.kind === "message")).toMatchObject([
      { mine: true, author: "You", tag: "Question about the offer", body: "Is relocation support included?" },
      { mine: false, tag: "Answer about the offer", body: "Yes, up to one month's salary." },
    ]);
    expect(seen.find((i) => i.kind === "offer")).toMatchObject({ respond: false, letterKey: "offers/letter.pdf" });
    expect(seen.at(-1)).toMatchObject({ kind: "status", event: true, label: "You accepted the offer" });
    expect((await listInbox(company)).find((t) => t.id === id)).toMatchObject({ unread: true, preview: "Offer accepted" });
    expect((await thread(company)).filter((i) => i.kind === "status" && i.event).map((i) => (i as { label: string }).label)).toEqual(["Offer accepted"]);
  });
});

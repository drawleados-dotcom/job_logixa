import { beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { applyToJob } from "@/lib/services/applications";
import { getThread, inboxUnreadCount, listInbox } from "@/lib/services/inbox";
import { confirmInterview, declineRescheduleRequest, requestInterviewReschedule, rescheduleInterview, scheduleInterview, setInterviewStatus } from "@/lib/services/hiring";
import { formatInTz } from "@/lib/utils";
import { ROUND_LABEL } from "@/lib/constants";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, student: Actor;
let appId: string;

const future = (days: number) => new Date(Date.now() + days * 86400_000);
const round = ROUND_LABEL.ROUND_1;
const items = async (a: Actor) => (await getThread(a, appId)).thread.items;
const card = async (a: Actor) => (await items(a)).find((i) => i.kind === "interview");

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  student = await makeStudent("Priya Sharma", "priya@student.test");
  const job = await createJob(company, { ...jobInput(), questions: [] }, { publish: true });
  const resume = await addUploadedResume(student, { key: "resumes/p.pdf", contentType: "application/pdf", size: 1, name: "p.pdf" });
  appId = (await applyToJob(student, { jobId: job.id, resumeId: resume.id, answers: {} })).id;
});

describe("Interviews in the Inbox", () => {
  let interviewId: string;
  const first = future(5);

  it("shows a scheduled interview in both inboxes as an unread card", async () => {
    const iv = await scheduleInterview(company, {
      applicationId: appId, round: "ROUND_1", scheduledAt: first, durationMinutes: 45, mode: "ONLINE", timezone: "Asia/Kolkata",
      meetingLink: "https://meet.example.com/abc", instructions: "Keep your ID ready", panelistIds: [],
    });
    interviewId = iv.id;
    expect(await inboxUnreadCount(student)).toBe(1);
    const [listed] = await listInbox(student);
    expect(listed).toMatchObject({ unread: true, preview: `${round} scheduled for ${formatInTz(first)}` });
    // The recruiter's inbox lists the conversation now that something was said in it.
    expect((await listInbox(company)).map((t) => t.id)).toEqual([appId]);

    expect(await card(student)).toMatchObject({
      kind: "interview", round, mine: false, author: expect.stringContaining("Nimbus Labs"), when: formatInTz(first), durationMinutes: 45, mode: "ONLINE",
      meetingLink: "https://meet.example.com/abc", instructions: "Keep your ID ready", status: "SCHEDULED", confirmed: false, canConfirm: true, canRequestReschedule: true,
    });
    // Only the student answers it.
    expect(await card(company)).toMatchObject({ kind: "interview", mine: true, author: "You", canConfirm: false, canRequestReschedule: false });
  });

  it("shows the candidate's confirmation on the card", async () => {
    await confirmInterview(student, interviewId);
    expect(await card(company)).toMatchObject({ confirmed: true });
    expect(await card(student)).toMatchObject({ confirmed: true, canConfirm: false });
  });

  it("notes a reschedule request and its decline in the conversation", async () => {
    const suggested = future(6);
    await requestInterviewReschedule(student, interviewId, { times: [suggested], reason: "University exam that day" });
    expect(await inboxUnreadCount(company)).toBe(1);
    expect(await card(company)).toMatchObject({ requestedTimes: [formatInTz(suggested)] });
    expect((await items(company)).at(-1)).toMatchObject({ kind: "status", event: true, label: `Priya Sharma asked to reschedule ${round}`, note: "University exam that day" });
    expect((await items(student)).at(-1)).toMatchObject({ kind: "status", label: `You asked to reschedule ${round}` });

    await declineRescheduleRequest(company, interviewId, "The panel is only free that day");
    expect((await items(student)).at(-1)).toMatchObject({ kind: "status", label: expect.stringMatching(/^Reschedule request declined/), note: "The panel is only free that day" });
    expect(await card(student)).toMatchObject({ requestedTimes: [], when: formatInTz(first) });
  });

  it("moves the card to the new time when the recruiter reschedules, and asks for confirmation again", async () => {
    const next = future(7);
    await rescheduleInterview(company, interviewId, { scheduledAt: next, reason: "Panel change" });
    expect(await inboxUnreadCount(student)).toBe(1);
    expect(await card(student)).toMatchObject({ when: formatInTz(next), rescheduled: true, confirmed: false, canConfirm: true });
    expect((await items(student)).at(-1)).toMatchObject({ kind: "status", label: `${round} moved to ${formatInTz(next)}`, note: "Panel change" });
  });

  it("marks a cancelled interview and stops offering actions", async () => {
    await setInterviewStatus(company, interviewId, "CANCELLED", "Role on hold");
    expect((await listInbox(student))[0]).toMatchObject({ unread: true, preview: `${round} cancelled` });
    expect(await card(student)).toMatchObject({ status: "CANCELLED", canConfirm: false, canRequestReschedule: false });
    expect((await items(student)).at(-1)).toMatchObject({ kind: "status", label: `${round} cancelled`, note: "Role on hold" });
  });
});

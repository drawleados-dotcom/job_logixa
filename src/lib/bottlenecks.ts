import type { ApplicationStage, InterviewRound, InterviewStatus, OfferStatus } from "@prisma/client";
import { ROUND_TO_STAGE, STUDENT_STAGE_LABEL, toStudentStage } from "./constants";
import { businessDaysBetween, businessDue, type RecruitmentSla } from "./recruitment-sla";
import { stageDue } from "./recruitment-health";
import { endOfDay } from "./dates";

/**
 * Hiring Bottleneck Detector (employer dashboard and /company/bottlenecks). Each of the five kinds
 * looks at the active candidates in its stages and counts the ones past their Recruitment SLA:
 *
 *   Overdue rate = overdue active candidates ÷ active candidates in the stage × 100
 *   below 10% Healthy · 10% to below 20% Warning · 20% or more Critical
 *
 * With fewer than MIN_SAMPLE candidates a rate says little (one late candidate of two is 50%),
 * so the stage is shown as "Low sample" instead of being rated. No database here.
 */

export const MIN_SAMPLE = 5;
export const BOTTLENECK_KINDS = ["screening", "interview", "assessment", "approval", "communication"] as const;
export type BottleneckKind = (typeof BOTTLENECK_KINDS)[number];
export type Severity = "Healthy" | "Warning" | "Critical" | "Low sample";

export const SEVERITY_TONE: Record<Severity, "success" | "warning" | "destructive" | "secondary"> = {
  Healthy: "success", Warning: "warning", Critical: "destructive", "Low sample": "secondary",
};

const STAGE_TITLE: Record<BottleneckKind, string> = {
  screening: "Application Screening", interview: "Interviews", assessment: "Assessment", approval: "Offer Approval", communication: "Candidate Communication",
};

/** The overdue rate (a whole percent; null with no one in the stage) and what it means. */
export function classify(overdue: number, active: number): { rate: number | null; severity: Severity } {
  if (active === 0) return { rate: null, severity: "Low sample" };
  const exact = (overdue / active) * 100;
  const rate = Math.round(exact);
  if (active < MIN_SAMPLE) return { rate, severity: "Low sample" };
  return { rate, severity: exact >= 20 ? "Critical" : exact >= 10 ? "Warning" : "Healthy" };
}

export type BottleneckApp = {
  id: string;
  name: string;
  jobTitle: string;
  stage: ApplicationStage;
  /** The stage as the company calls it. */
  stageLabel: string;
  stageChangedAt: Date;
  appliedAt: Date;
  assignedTo: { id: string; name: string } | null;
  interviews: { id: string; round: InterviewRound; status: InterviewStatus; scheduledAt: Date; durationMinutes: number; feedbackCount: number }[];
  offer: { status: OfferStatus; sentAt: Date | null; expiresAt: Date | null } | null;
  messages: { fromCompany: boolean; createdAt: Date }[];
};

/** What a row's quick action does, besides opening the candidate (lib/services/bottlenecks.ts carries them out). */
export type QuickAction = "remind-candidate" | "remind-evaluators" | "escalate" | "status-update";

export type BottleneckRow = {
  id: string;
  name: string;
  jobTitle: string;
  stage: string;
  /** Business days in the stage (or since the last update, for communication). */
  waitingDays: number;
  /** Business days past the SLA; 0 when less than a day late. */
  overdueDays: number;
  reason: string;
  /** The recommended action. It always opens the candidate's record. */
  action: string;
  href: string;
  quick?: { kind: QuickAction; label: string; interviewId?: string };
};

export type Bottleneck = {
  kind: BottleneckKind;
  title: string;
  /** The stage's name on the detector's own pages. */
  label: string;
  description: string;
  /** "SLA 3 business days" and the like. */
  sla: string;
  active: number;
  overdue: number;
  rate: number | null;
  severity: Severity;
  recommendation: string;
  rows: BottleneckRow[];
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const days = (n: number) => plural(n, "business day");
const candidateHref = (id: string) => `/company/candidates/${id}`;

const ended = (i: BottleneckApp["interviews"][number]) => +i.scheduledAt + i.durationMinutes * 60_000;
const counts = (i: BottleneckApp["interviews"][number]) => i.status !== "CANCELLED" && i.status !== "NO_SHOW";

/** The oldest candidate message the company hasn't answered yet, if any. */
export function unansweredSince(messages: BottleneckApp["messages"]): Date | null {
  const sorted = [...messages].sort((a, b) => +a.createdAt - +b.createdAt);
  let since: Date | null = null;
  for (const m of sorted) since = m.fromCompany ? null : since ?? m.createdAt;
  return since;
}

/** When the company last told the candidate something: a stage change or a message (or the application itself). */
export function lastCompanyContact(a: Pick<BottleneckApp, "stageChangedAt" | "appliedAt" | "messages">): Date {
  const sent = a.messages.filter((m) => m.fromCompany).map((m) => +m.createdAt);
  return new Date(Math.max(+a.appliedAt, +a.stageChangedAt, ...sent));
}

type Measured = { app: BottleneckApp; due: Date; from: Date; reason: string; action: string; quick?: BottleneckRow["quick"] };

function build(kind: BottleneckKind, meta: { title: string; description: string; sla: string }, measured: Measured[], now: Date, recommend: (late: Measured[]) => string): Bottleneck {
  const late = measured.filter((m) => now > m.due);
  const { rate, severity } = classify(late.length, measured.length);
  const rows = late
    .map<BottleneckRow>((m) => ({
      id: m.app.id, name: m.app.name, jobTitle: m.app.jobTitle, stage: m.app.stageLabel,
      waitingDays: businessDaysBetween(m.from, now), overdueDays: businessDaysBetween(m.due, now),
      reason: m.reason, action: m.action, href: candidateHref(m.app.id), quick: m.quick,
    }))
    .sort((a, b) => b.overdueDays - a.overdueDays || b.waitingDays - a.waitingDays);
  return { kind, ...meta, label: STAGE_TITLE[kind], active: measured.length, overdue: late.length, rate, severity, recommendation: late.length ? recommend(late) : measured.length ? "Every candidate here is within the SLA." : "No candidates are at this step right now.", rows };
}

/** The screening queue per recruiter, for "reassign pending applications". */
export function screeningLoad(apps: BottleneckApp[], due: (a: BottleneckApp) => Date, now: Date) {
  const by = new Map<string, { id: string | null; name: string; pending: number; overdue: number }>();
  for (const a of apps) {
    const key = a.assignedTo?.id ?? "";
    const row = by.get(key) ?? { id: a.assignedTo?.id ?? null, name: a.assignedTo?.name ?? "Unassigned", pending: 0, overdue: 0 };
    row.pending++;
    if (now > due(a)) row.overdue++;
    by.set(key, row);
  }
  return [...by.values()].sort((a, b) => b.overdue - a.overdue || b.pending - a.pending);
}

export const SCREENING_STAGES: ApplicationStage[] = ["NEW", "SCREENING"];
export const INTERVIEW_STAGES: ApplicationStage[] = ["SHORTLISTED", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW"];
export const APPROVAL_STAGES: ApplicationStage[] = ["SELECTED", "OFFER_RELEASED"];
/** Candidates who are still waiting to hear from the company. */
export const COMMUNICATION_STAGES: ApplicationStage[] = ["NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "ON_HOLD"];

/** The five bottlenecks, worked out from the active applications and the company's SLAs. */
export function detectBottlenecks(apps: BottleneckApp[], sla: RecruitmentSla, now: Date): Bottleneck[] {
  const inStages = (stages: ApplicationStage[]) => apps.filter((a) => stages.includes(a.stage));

  // 1. Screening: applications waiting for a recruiter's review.
  const screeningApps = inStages(SCREENING_STAGES);
  const screeningDue = (a: BottleneckApp) => businessDue(a.stageChangedAt, sla.screeningDays);
  const load = screeningLoad(screeningApps, screeningDue, now);
  const screening = build("screening", {
    title: "Screening Bottleneck", description: "Applications waiting for a recruiter's review", sla: `SLA ${days(sla.screeningDays)}`,
  }, screeningApps.map((a) => ({
    app: a, due: screeningDue(a), from: a.stageChangedAt,
    reason: a.stage === "NEW" ? "Not reviewed yet" : "Screening not finished",
    action: a.assignedTo ? "Review application" : "Assign a recruiter",
  })), now, (late) => {
    const unassigned = late.filter((m) => !m.app.assignedTo).length;
    const assigned = load.filter((r) => r.id);
    const top = assigned[0];
    const free = assigned.length > 1 ? [...assigned].sort((a, b) => a.pending - b.pending)[0] : null;
    if (unassigned) return `Assign the ${plural(unassigned, "overdue application")} nobody owns to a recruiter.`;
    if (top && free && free.id !== top.id && top.overdue > late.length / 2) return `Reassign some of ${top.name}'s ${plural(top.pending, "pending application")} to ${free.name}, who has ${free.pending}.`;
    return "Increase screening capacity: add a second screener to this queue or block daily review time.";
  });

  // 2. Interview: shortlisted candidates whose interviews are not progressing.
  const interviewApps = inStages(INTERVIEW_STAGES);
  const interview = build("interview", {
    title: "Interview Bottleneck", description: "Shortlisted candidates whose interviews are not progressing",
    sla: `SLA ${days(sla.technicalInterviewDays)} technical · ${days(sla.hrInterviewDays)} HR`,
  }, interviewApps.map((a) => {
    const round = a.stage === "SHORTLISTED" ? [] : a.interviews.filter((i) => counts(i) && ROUND_TO_STAGE[i.round] === a.stage);
    const held = round.filter((i) => ended(i) <= +now);
    const upcoming = round.some((i) => i.status === "SCHEDULED" && ended(i) > +now);
    const reason = a.stage === "SHORTLISTED" ? "Shortlisted, no interview yet"
      : upcoming ? "Interview booked past the SLA"
      : !held.length ? "Interview not scheduled"
      : held.some((i) => i.feedbackCount === 0) ? "Interview held, feedback pending"
      : "Interview done, decision pending";
    const action = reason.includes("feedback") ? "Collect feedback" : reason.includes("decision") ? "Decide on next step" : "Schedule interview";
    return { app: a, due: stageDue(a.stage, a.stageChangedAt, a.interviews, sla)!, from: a.stageChangedAt, reason, action };
  }), now, (late) => {
    const unscheduled = late.filter((m) => m.action === "Schedule interview").length;
    const feedback = late.filter((m) => m.action === "Collect feedback").length;
    const decide = late.length - unscheduled - feedback;
    return [
      unscheduled && `Book interviews for ${plural(unscheduled, "candidate")} in the suggested free slots.`,
      feedback && `Ask interviewers for feedback on ${plural(feedback, "held interview")}.`,
      decide && `Decide the next step for ${plural(decide, "interviewed candidate")}.`,
    ].filter(Boolean).join(" ");
  });

  // 3. Assessment: assessments the candidate hasn't done, and ones waiting for an evaluator.
  const assessmentApps = inStages(["ASSESSMENT"]);
  const assessment = build("assessment", {
    title: "Assessment Bottleneck", description: "Assessments pending with candidates or waiting for an evaluator's review", sla: `SLA ${days(sla.assessmentDays)}`,
  }, assessmentApps.map((a) => {
    const review = a.interviews.find((i) => i.round === "ASSESSMENT" && counts(i) && ended(i) <= +now && i.feedbackCount === 0);
    return review
      ? { app: a, due: stageDue(a.stage, a.stageChangedAt, a.interviews, sla)!, from: a.stageChangedAt, reason: "Evaluator review pending", action: "Review assessment", quick: { kind: "remind-evaluators" as const, label: "Remind evaluators", interviewId: review.id } }
      : { app: a, due: stageDue(a.stage, a.stageChangedAt, a.interviews, sla)!, from: a.stageChangedAt, reason: "Candidate hasn't completed it", action: "Check assessment", quick: { kind: "remind-candidate" as const, label: "Remind candidate" } };
  }), now, (late) => {
    const reviews = late.filter((m) => m.quick?.kind === "remind-evaluators").length;
    const pending = late.length - reviews;
    return [
      pending && `Send a reminder to ${plural(pending, "candidate")} who haven't completed the assessment.`,
      reviews && `Remind evaluators about ${plural(reviews, "assessment")} waiting for review.`,
    ].filter(Boolean).join(" ");
  });

  // 4. Approval: selected candidates waiting for HR or the hiring manager, and offers waiting for an answer.
  const approvalApps = inStages(APPROVAL_STAGES);
  const approval = build("approval", {
    title: "Approval Bottleneck", description: "Candidates waiting for HR or hiring-manager approval, and offers waiting for a decision",
    sla: `SLA ${days(sla.offerApprovalDays)} approval · ${days(sla.offerAcceptanceDays)} acceptance`,
  }, approvalApps.flatMap<Measured>((a) => {
    if (a.stage === "SELECTED") {
      return [{
        app: a, due: businessDue(a.stageChangedAt, sla.offerApprovalDays), from: a.stageChangedAt,
        reason: a.offer?.status === "DRAFT" ? "Offer drafted, awaiting approval" : "Offer not prepared",
        action: "Approve offer", quick: { kind: "escalate", label: "Escalate" },
      }];
    }
    if (a.offer?.status !== "SENT") return [];
    const sent = a.offer.sentAt ?? a.stageChangedAt;
    return [{
      app: a, due: a.offer.expiresAt ? endOfDay(a.offer.expiresAt) : businessDue(sent, sla.offerAcceptanceDays), from: sent,
      reason: "Offer awaiting the candidate's decision", action: "Follow up on offer", quick: { kind: "status-update", label: "Send follow-up" },
    }];
  }), now, (late) => {
    const approvals = late.filter((m) => m.quick?.kind === "escalate").length;
    const offers = late.length - approvals;
    return [
      approvals && `Escalate ${plural(approvals, "pending approval")} to your HR manager or company administrator.`,
      offers && `Follow up on ${plural(offers, "offer")} past the acceptance deadline, or extend it.`,
    ].filter(Boolean).join(" ");
  });

  // 5. Communication: candidates waiting too long for a reply or a status update.
  const communicationApps = inStages(COMMUNICATION_STAGES);
  const communication = build("communication", {
    title: "Candidate Communication Bottleneck", description: "Candidates waiting too long for a reply or a status update",
    sla: `SLA ${days(sla.candidateResponseDays)} reply · ${days(sla.statusUpdateDays)} update`,
  }, communicationApps.map((a) => {
    const asked = unansweredSince(a.messages);
    const told = lastCompanyContact(a);
    const replyDue = asked && businessDue(asked, sla.candidateResponseDays);
    const updateDue = businessDue(told, sla.statusUpdateDays);
    const reply = !!replyDue && (now > replyDue || replyDue <= updateDue);
    return {
      app: a, due: reply ? replyDue! : updateDue, from: reply ? asked! : told,
      reason: reply ? "Message unanswered" : "No status update", action: reply ? "Reply to candidate" : "Send status update",
      quick: { kind: "status-update" as const, label: reply ? "Draft reply" : "Draft update" },
    };
  }), now, (late) => `Approve personalised status updates for ${plural(late.length, "candidate")}: each one is drafted from where they are in the process.`);

  return [screening, interview, assessment, approval, communication];
}

/** The figures above the report. A candidate late at a stage and for a reply is two cases. */
export function bottleneckSummary(list: Pick<Bottleneck, "overdue" | "severity" | "rows">[]) {
  return {
    overdue: list.reduce((n, b) => n + b.overdue, 0),
    critical: list.filter((b) => b.severity === "Critical").length,
    /** Business days past the SLA of the candidate who is latest. */
    longestDelay: Math.max(0, ...list.flatMap((b) => b.rows.map((r) => r.overdueDays))),
  };
}

/** What to do about a stage, by what most of its overdue candidates need (a row's `action`). */
const ACTION_TITLE: Record<string, string> = {
  "Review application": "Review applications", "Assign a recruiter": "Assign recruiters",
  "Schedule interview": "Schedule interviews", "Collect feedback": "Collect interview feedback", "Decide on next step": "Decide on next steps",
  "Review assessment": "Remind evaluators", "Check assessment": "Remind candidates",
  "Approve offer": "Escalate approvals", "Follow up on offer": "Follow up on offers",
  "Reply to candidate": "Reply to candidates", "Send status update": "Send status updates",
};
const OVERDUE_NOUN: Record<BottleneckKind, [string, string]> = {
  screening: ["application overdue", "applications overdue"], interview: ["candidate waiting", "candidates waiting"],
  assessment: ["assessment pending", "assessments pending"], approval: ["offer awaiting a decision", "offers awaiting a decision"],
  communication: ["candidate waiting to hear from you", "candidates waiting to hear from you"],
};

/** One action for each stage with overdue candidates: critical stages first, then warnings, then the most overdue. */
export function recommendedActions(list: Pick<Bottleneck, "kind" | "overdue" | "severity" | "rows">[]) {
  const rank = (s: Severity) => (s === "Critical" ? 0 : s === "Warning" ? 1 : 2);
  return list.filter((b) => b.overdue > 0).sort((a, b) => rank(a.severity) - rank(b.severity) || b.overdue - a.overdue).map((b) => {
    const tally = new Map<string, number>();
    for (const r of b.rows) tally.set(r.action, (tally.get(r.action) ?? 0) + 1);
    const most = [...tally].sort((x, y) => y[1] - x[1])[0]![0];
    return { kind: b.kind, title: ACTION_TITLE[most] ?? most, detail: plural(b.overdue, ...OVERDUE_NOUN[b.kind]) };
  });
}

/** A status update for a waiting candidate, written for the recruiter to check and send. */
export function statusUpdateMessage(c: { candidateName: string; jobTitle: string; companyName: string; stage: ApplicationStage; unanswered: boolean }) {
  const first = c.candidateName.trim().split(/\s+/)[0] || c.candidateName;
  const label = STUDENT_STAGE_LABEL[toStudentStage(c.stage, false)];
  const opening = c.unanswered
    ? `Thank you for your message about the ${c.jobTitle} role, and sorry for the slow reply.`
    : `We wanted to give you an update on your application for the ${c.jobTitle} role.`;
  const where: Partial<Record<ApplicationStage, string>> = {
    NEW: "Our team is still reviewing applications, and we expect to get back to you with the next step within a few days.",
    SCREENING: "Our team is reviewing your profile now, and we expect to get back to you with the next step within a few days.",
    SHORTLISTED: "You've been shortlisted, and we're arranging your interview. We'll share the schedule with you shortly.",
    ASSESSMENT: "Your application is at the assessment step. If you haven't completed the assessment yet, please do so at your earliest convenience.",
    INTERVIEW_1: "We're coordinating the next interview with our panel and will confirm the details soon.",
    INTERVIEW_2: "We're coordinating the next interview with our panel and will confirm the details soon.",
    HR_INTERVIEW: "We're scheduling your HR conversation and will confirm the time soon.",
    SELECTED: "We're pleased to say we're finalising an offer for you, and will share it as soon as it is approved.",
    OFFER_RELEASED: "Your offer is waiting for your decision. Please let us know if you have any questions about it.",
    ON_HOLD: "Your application is on hold while we finalise the role's requirements. We'll be in touch as soon as we can move forward.",
  };
  return `Hi ${first},\n\n${opening} Your application is currently at "${label}". ${where[c.stage] ?? "We'll be in touch with the next step soon."}\n\nThank you for your patience.\n${c.companyName} Recruitment Team`;
}

// ───────── Interviewer availability ─────────

/** Minutes the time zone is ahead of UTC at that moment (Asia/Kolkata: 330). */
function zoneOffset(at: Date, timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!);
  return Math.round((asUtc - +at) / 60_000);
}
/** That wall-clock time on that calendar day in the time zone. */
function zoned(ymd: { y: number; m: number; d: number }, hour: number, timeZone: string) {
  const guess = new Date(Date.UTC(ymd.y, ymd.m, ymd.d, hour));
  return new Date(+guess - zoneOffset(guess, timeZone) * 60_000);
}

export type Busy = { userId: string; start: Date; end: Date };
export type Interviewer = { id: string; name: string };

/**
 * Who is free over the next `days` business days (hourly slots from 10:00 to 18:00 in the company's
 * time zone), and the first slots at least one interviewer can take. An interviewer with no free slot
 * in that time is unavailable.
 */
export function interviewerAvailability(people: Interviewer[], busy: Busy[], now: Date, opts: { days?: number; timeZone?: string; firstHour?: number; lastHour?: number; suggest?: number } = {}) {
  const { days: span = 3, timeZone = "Asia/Kolkata", firstHour = 10, lastHour = 18, suggest = 3 } = opts;
  const slots: { start: Date; end: Date }[] = [];
  const day = new Date(now);
  while (slots.length === 0 || new Set(slots.map((s) => s.start.toDateString())).size < span) {
    const local = new Date(+day + zoneOffset(day, timeZone) * 60_000);
    const dow = local.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      const ymd = { y: local.getUTCFullYear(), m: local.getUTCMonth(), d: local.getUTCDate() };
      for (let h = firstHour; h < lastHour; h++) {
        const start = zoned(ymd, h, timeZone);
        if (+start > +now) slots.push({ start, end: new Date(+start + 3_600_000) });
      }
    }
    day.setTime(+day + 86_400_000);
    if (+day - +now > 30 * 86_400_000) break;
  }
  const isFree = (userId: string, s: { start: Date; end: Date }) => !busy.some((b) => b.userId === userId && +b.start < +s.end && +b.end > +s.start);
  const interviewers = people.map((p) => {
    const free = slots.filter((s) => isFree(p.id, s)).length;
    const booked = busy.filter((b) => b.userId === p.id && +b.end > +now && +b.start < +(slots.at(-1)?.end ?? now)).length;
    return { ...p, booked, free, available: free > 0 };
  }).sort((a, b) => Number(b.available) - Number(a.available) || b.free - a.free || a.name.localeCompare(b.name));
  const suggestions = slots
    .map((s) => ({ ...s, free: people.filter((p) => isFree(p.id, s)).map((p) => p.name) }))
    .filter((s) => s.free.length > 0)
    .slice(0, suggest);
  return { interviewers, slots: suggestions, timeZone };
}

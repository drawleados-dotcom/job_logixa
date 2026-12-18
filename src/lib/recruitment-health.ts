import type { ApplicationStage, InterviewRound, InterviewStatus, OfferStatus } from "@prisma/client";
import { ROUND_TO_STAGE } from "./constants";

/**
 * How long candidates wait, and the Recruitment Health score built on it (employer dashboard).
 * No database here: services/recruitment-pace.ts loads the records.
 */

const DAY = 86_400_000;

/**
 * Days a candidate can stay in a stage before they count as delayed. Stages that wait on the
 * candidate (an offer is out) or that the company parked (On hold) have no limit.
 */
export const STAGE_LIMIT_DAYS: Partial<Record<ApplicationStage, number>> = {
  NEW: 5, SCREENING: 7, SHORTLISTED: 7, ASSESSMENT: 10, INTERVIEW_1: 7, INTERVIEW_2: 7, HR_INTERVIEW: 7, SELECTED: 5,
};
export const LIMITED_STAGES = Object.keys(STAGE_LIMIT_DAYS) as ApplicationStage[];
/** Days an interviewer has to submit the scorecard after the interview. */
export const SCORECARD_LIMIT_DAYS = 2;

type InterviewTime = { round: InterviewRound; status: InterviewStatus; scheduledAt: Date };

/**
 * When a candidate who entered a stage should have been moved on; null for a stage without a limit.
 * In an interview or assessment stage the clock starts at the interview itself, not when it was booked.
 */
export function stageDue(stage: ApplicationStage, enteredAt: Date, interviews: InterviewTime[] = []): Date | null {
  const days = STAGE_LIMIT_DAYS[stage];
  if (!days) return null;
  const held = interviews.filter((i) => i.status !== "CANCELLED" && ROUND_TO_STAGE[i.round] === stage).map((i) => +i.scheduledAt);
  return new Date(Math.max(+enteredAt, ...held) + days * DAY);
}

export type Severity = "Critical" | "Warning";
/** Critical: ten or more are delayed, or someone has waited over twice the limit. */
export function severity(overdue: number, longestLateDays: number, limitDays: number): Severity {
  return overdue >= 10 || longestLateDays > limitDays ? "Critical" : "Warning";
}

export type HealthApplication = {
  stage: ApplicationStage;
  stageChangedAt: Date;
  history: { toStage: ApplicationStage; createdAt: Date }[]; // oldest first
  interviews: (InterviewTime & { feedback: { createdAt: Date }[] })[];
  offer: { status: OfferStatus; respondedAt: Date | null } | null;
};
export type HealthPart = { label: string; hint: string; met: number; total: number; percent: number | null };
export type Health = { score: number | null; parts: HealthPart[] };

/**
 * One task with a deadline. It is settled when it is done or when its deadline passes, whichever
 * comes first, so each one counts in exactly one period; not settled yet means it isn't counted.
 */
function settle(due: Date, doneAt: Date | null, now: Date) {
  if (doneAt && doneAt <= due) return { at: doneAt, met: true };
  return due <= now ? { at: due, met: false } : null;
}

/** The score for what was settled from `from` (null: since the start) up to `to`. The average of the parts that have data. */
export function recruitmentHealth(apps: HealthApplication[], from: Date | null, to: Date): Health {
  const tally = { review: [0, 0], moves: [0, 0], scorecards: [0, 0], offers: [0, 0] } as Record<"review" | "moves" | "scorecards" | "offers", [number, number]>;
  const within = (d: Date) => (!from || d >= from) && d <= to;
  const count = (k: keyof typeof tally, r: { at: Date; met: boolean } | null) => {
    if (!r || !within(r.at)) return;
    tally[k][1]++;
    if (r.met) tally[k][0]++;
  };
  for (const a of apps) {
    const steps = a.history.map((h) => ({ stage: h.toStage, at: h.createdAt }));
    // The application itself is the record of where the candidate is now.
    steps.splice(Math.max(0, steps.length - 1), 1, { stage: a.stage, at: a.stageChangedAt });
    steps.forEach((s, i) => {
      const next = steps[i + 1];
      const due = stageDue(s.stage, s.at, a.interviews);
      if (!due) return;
      if (next?.stage === "WITHDRAWN" && next.at <= due) return; // the candidate left in time: not the company's doing
      count(s.stage === "NEW" ? "review" : "moves", settle(due, next?.at ?? null, to));
    });
    for (const i of a.interviews) {
      if (i.status === "CANCELLED" || i.status === "NO_SHOW") continue;
      const first = i.feedback.length ? new Date(Math.min(...i.feedback.map((f) => +f.createdAt))) : null;
      count("scorecards", settle(new Date(+i.scheduledAt + SCORECARD_LIMIT_DAYS * DAY), first, to));
    }
    if (a.offer?.respondedAt && (a.offer.status === "ACCEPTED" || a.offer.status === "DECLINED")) count("offers", { at: a.offer.respondedAt, met: a.offer.status === "ACCEPTED" });
  }
  const part = (k: keyof typeof tally, label: string, hint: string): HealthPart => {
    const [met, total] = tally[k];
    return { label, hint, met, total, percent: total ? Math.round((met / total) * 100) : null };
  };
  const parts = [
    part("review", "Applications reviewed on time", `Moved out of the first stage within ${STAGE_LIMIT_DAYS.NEW} days`),
    part("moves", "Candidates moved on time", "Decided within the time limit of each later stage"),
    part("scorecards", "Scorecards on time", `Interview feedback submitted within ${SCORECARD_LIMIT_DAYS} days`),
    part("offers", "Offers accepted", "Accepted out of all offers candidates answered"),
  ];
  const known = parts.flatMap((p) => (p.percent == null ? [] : [p.percent]));
  return { score: known.length ? Math.round(known.reduce((n, p) => n + p, 0) / known.length) : null, parts };
}

export type HealthBand = { label: string; tone: "success" | "warning" | "destructive" };
export function healthBand(score: number): HealthBand {
  if (score >= 70) return { label: "Good", tone: "success" };
  if (score >= 40) return { label: "Fair", tone: "warning" };
  return { label: "Needs attention", tone: "destructive" };
}

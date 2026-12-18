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
  messages: { fromCompany: boolean; createdAt: Date }[];
  interviews: (InterviewTime & {
    durationMinutes: number;
    updatedAt: Date;
    events: { action: string; createdAt: Date }[];
  })[];
  offer: { status: OfferStatus; sentAt: Date | null; expiresAt: Date | null; respondedAt: Date | null } | null;
};
export type HealthPart = { label: string; hint: string; weight: number; met: number; total: number; percent: number | null };
export type Health = { score: number | null; parts: HealthPart[] };

const CANDIDATE_RESPONSE_LIMIT_DAYS = 2;

/**
 * One task with a deadline. It is settled when it is done or when its deadline passes, whichever
 * comes first, so each one counts in exactly one period; not settled yet means it isn't counted.
 */
function settle(due: Date, doneAt: Date | null, now: Date) {
  if (doneAt && doneAt <= due) return { at: doneAt, met: true };
  return due <= now ? { at: due, met: false } : null;
}

/** The score for what was settled from `from` (null: since the start) up to `to`. */
export function recruitmentHealth(apps: HealthApplication[], from: Date | null, to: Date): Health {
  const tally = { screening: [0, 0], response: [0, 0], interviews: [0, 0], movement: [0, 0], offers: [0, 0] } as Record<"screening" | "response" | "interviews" | "movement" | "offers", [number, number]>;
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
      count(s.stage === "NEW" ? "screening" : "movement", settle(due, next?.at ?? null, to));
    });

    const messages = [...a.messages].sort((x, y) => +x.createdAt - +y.createdAt);
    messages.forEach((message, i) => {
      if (message.fromCompany) return;
      const response = messages.slice(i + 1).find((next) => next.fromCompany);
      const due = new Date(+message.createdAt + CANDIDATE_RESPONSE_LIMIT_DAYS * DAY);
      count("response", settle(due, response?.createdAt ?? null, to));
    });

    for (const i of a.interviews) {
      if (i.status === "CANCELLED" || i.status === "NO_SHOW") continue;
      const due = new Date(+i.scheduledAt + i.durationMinutes * 60_000);
      const completed = i.events.find((event) => event.action === "COMPLETED")?.createdAt
        ?? (i.status === "COMPLETED" ? i.updatedAt : null);
      count("interviews", settle(due, completed, to));
    }

    if (a.offer?.sentAt && a.offer.expiresAt) {
      const responded = a.offer.status === "ACCEPTED" || a.offer.status === "DECLINED" ? a.offer.respondedAt : null;
      count("offers", settle(a.offer.expiresAt, responded, to));
    }
  }
  const part = (k: keyof typeof tally, label: string, hint: string, weight: number): HealthPart => {
    const [met, total] = tally[k];
    return { label, hint, weight, met, total, percent: total ? Math.round((met / total) * 100) : null };
  };
  const parts: HealthPart[] = [
    part("screening", "Screening Speed", "Applications reviewed within the screening deadline", 0.25),
    part("response", "Candidate Response", "Candidate communications answered on time", 0.20),
    part("interviews", "Interview Progress", "Interviews completed within the target schedule", 0.20),
    part("movement", "Pipeline Movement", "Applications progressing within defined stage deadlines", 0.20),
    part("offers", "Offer Follow-through", "Offers receiving a decision within the agreed deadline", 0.15),
  ];
  const score = parts.every((p) => p.percent != null)
    ? Math.round(parts.reduce((total, p) => total + p.percent! * p.weight, 0))
    : null;
  return { score, parts };
}

export const HEALTH_BANDS = [
  { min: 85, max: 100, label: "Excellent", meaning: "Recruitment operations are performing well", tone: "success" },
  { min: 70, max: 84, label: "Good", meaning: "Healthy operations with improvement opportunities", tone: "success" },
  { min: 50, max: 69, label: "Needs Attention", meaning: "Recruitment delays require action", tone: "warning" },
  { min: 0, max: 49, label: "Critical", meaning: "Significant operational issues", tone: "destructive" },
] as const;
export type HealthBand = (typeof HEALTH_BANDS)[number];
export function healthBand(score: number): HealthBand {
  return HEALTH_BANDS.find((band) => score >= band.min && score <= band.max) ?? HEALTH_BANDS[HEALTH_BANDS.length - 1]!;
}

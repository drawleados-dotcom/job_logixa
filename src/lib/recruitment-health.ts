import type { ApplicationStage, InterviewRound, InterviewStatus, OfferStatus } from "@prisma/client";
import { ROUND_TO_STAGE } from "./constants";
import { businessDue, DEFAULT_SLA, LIMITED_STAGES, stageSlaDays, type RecruitmentSla } from "./recruitment-sla";
import { endOfDay } from "./dates";

/**
 * How long candidates wait, and the Recruitment Health score built on it (employer dashboard).
 * Deadlines are the company's Recruitment SLAs, in business days (lib/recruitment-sla.ts).
 * No database here: services/recruitment-pace.ts loads the records.
 */

export { LIMITED_STAGES };

type InterviewTime = { round: InterviewRound; status: InterviewStatus; scheduledAt: Date };

/**
 * When a candidate who entered a stage should have been moved on; null for a stage without a limit.
 * In an interview or assessment stage the clock starts at the interview itself, not when it was booked.
 * An offer that is out is measured from the offer (offer acceptance), not here.
 */
export function stageDue(stage: ApplicationStage, enteredAt: Date, interviews: InterviewTime[] = [], sla: RecruitmentSla = DEFAULT_SLA): Date | null {
  const days = stage === "OFFER_RELEASED" ? null : stageSlaDays(stage, sla);
  if (!days) return null;
  const held = interviews.filter((i) => i.status !== "CANCELLED" && ROUND_TO_STAGE[i.round] === stage).map((i) => +i.scheduledAt);
  return businessDue(new Date(Math.max(+enteredAt, ...held)), days);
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
export type HealthKey = "screening" | "response" | "interviews" | "movement" | "offers";
export type HealthPart = { key: HealthKey; label: string; hint: string; weight: number; met: number; total: number; percent: number | null };
export type Health = { score: number | null; parts: HealthPart[] };

/**
 * One task with a deadline. It is settled when it is done or when its deadline passes, whichever
 * comes first, so each one counts in exactly one period; not settled yet means it isn't counted.
 */
function settle(due: Date, doneAt: Date | null, now: Date) {
  if (doneAt && doneAt <= due) return { at: doneAt, met: true };
  return due <= now ? { at: due, met: false } : null;
}

/** The score for what was settled from `from` (null: since the start) up to `to`. */
export function recruitmentHealth(apps: HealthApplication[], from: Date | null, to: Date, sla: RecruitmentSla = DEFAULT_SLA): Health {
  const tally = { screening: [0, 0], response: [0, 0], interviews: [0, 0], movement: [0, 0], offers: [0, 0] } as Record<HealthKey, [number, number]>;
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
      const due = stageDue(s.stage, s.at, a.interviews, sla);
      if (!due) return;
      if (next?.stage === "WITHDRAWN" && next.at <= due) return; // the candidate left in time: not the company's doing
      count(s.stage === "NEW" ? "screening" : "movement", settle(due, next?.at ?? null, to));
    });

    const messages = [...a.messages].sort((x, y) => +x.createdAt - +y.createdAt);
    messages.forEach((message, i) => {
      if (message.fromCompany) return;
      const response = messages.slice(i + 1).find((next) => next.fromCompany);
      const due = businessDue(message.createdAt, sla.candidateResponseDays);
      count("response", settle(due, response?.createdAt ?? null, to));
    });

    for (const i of a.interviews) {
      if (i.status === "CANCELLED" || i.status === "NO_SHOW") continue;
      // On time until the end of the day it was held (India time): nobody marks it the minute it ends.
      const due = endOfDay(new Date(+i.scheduledAt + i.durationMinutes * 60_000));
      const completed = i.events.find((event) => event.action === "COMPLETED")?.createdAt
        ?? (i.status === "COMPLETED" ? i.updatedAt : null);
      count("interviews", settle(due, completed, to));
    }

    if (a.offer?.sentAt) {
      // An offer without its own expiry date is due by the Offer acceptance SLA.
      const due = a.offer.expiresAt ? endOfDay(a.offer.expiresAt) : businessDue(a.offer.sentAt, sla.offerAcceptanceDays);
      const responded = a.offer.status === "ACCEPTED" || a.offer.status === "DECLINED" ? a.offer.respondedAt : null;
      count("offers", settle(due, responded, to));
    }
  }
  const part = (key: HealthKey, label: string, hint: string, weight: number): HealthPart => {
    const [met, total] = tally[key];
    return { key, label, hint, weight, met, total, percent: total ? Math.round((met / total) * 100) : null };
  };
  const parts: HealthPart[] = [
    part("screening", "Screening Speed", "Applications reviewed within the screening deadline", 0.25),
    part("response", "Candidate Response", "Candidate communications answered on time", 0.20),
    part("interviews", "Interview Progress", "Interviews marked completed by the end of the day they were held", 0.20),
    part("movement", "Pipeline Movement", "Applications progressing within defined stage deadlines", 0.20),
    part("offers", "Offer Follow-through", "Offers receiving a decision within the agreed deadline", 0.15),
  ];
  // An indicator nothing came due for is left out, and the others share its weight in proportion to their own.
  const scored = parts.filter((p) => p.percent != null);
  const weight = scored.reduce((total, p) => total + p.weight, 0);
  const score = scored.length ? Math.round(scored.reduce((total, p) => total + p.percent! * p.weight, 0) / weight) : null;
  return { score, parts };
}

/** "Based on 4 of 5 indicators. No data yet for Candidate Response.", or null when every indicator (or none) has data. */
export function healthBasis(parts: HealthPart[]) {
  const missing = parts.filter((p) => p.percent == null).map((p) => p.label);
  if (!missing.length || missing.length === parts.length) return null;
  return `Based on ${parts.length - missing.length} of ${parts.length} indicators. No data yet for ${missing.join(", ")}.`;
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

/** An indicator's own percentage on the same scale as the score: green from 70, orange from 50, red below. */
export function indicatorTone(percent: number): HealthBand["tone"] {
  return healthBand(percent).tone;
}

/** What to do about each indicator when it is below Good, and where to do it. */
const ADVICE: Record<HealthKey, { recommendation: string; action: string; href: string }> = {
  screening: { recommendation: "Review new applications within the screening SLA: split the queue between recruiters or set aside daily screening time.", action: "Screen overdue applications", href: "/company/bottlenecks/screening" },
  response: { recommendation: "Answer candidates' messages within the reply SLA. Unanswered questions are the most common reason candidates drop out.", action: "Reply to waiting candidates", href: "/company/bottlenecks/communication" },
  interviews: { recommendation: "Hold interviews when scheduled and mark them completed with feedback the same day.", action: "Complete pending interviews", href: "/company/interviews?when=feedback" },
  movement: { recommendation: "Move candidates on, or reject them, before their stage's SLA runs out: decide after each round.", action: "Move delayed candidates", href: "/company/candidates?delayed=1" },
  offers: { recommendation: "Follow up on offers before they expire, and set an expiry date on every offer you send.", action: "Follow up on open offers", href: "/company/offers?status=SENT" },
};

export type HealthAdvice = { key: HealthKey; label: string; percent: number; tone: HealthBand["tone"]; recommendation: string; action: string; href: string };

/**
 * Recommendations for every indicator below 70%, and the priority actions among them: the
 * indicators below 50%, or else the weakest one. Weakest and heaviest first.
 */
export function healthAdvice(parts: HealthPart[]) {
  const weak = parts
    .filter((p): p is HealthPart & { percent: number } => p.percent != null && p.percent < 70)
    .sort((a, b) => a.percent - b.percent || b.weight - a.weight)
    .map<HealthAdvice>((p) => ({ key: p.key, label: p.label, percent: p.percent, tone: indicatorTone(p.percent), ...ADVICE[p.key] }));
  const critical = weak.filter((p) => p.percent < 50);
  return { recommendations: weak, priorities: critical.length ? critical : weak.slice(0, 1) };
}

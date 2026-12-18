import type { ApplicationStage } from "@prisma/client";
import { addBusinessDays, differenceInBusinessDays } from "date-fns";

/**
 * Recruitment SLAs: how many business days (Monday to Friday) a candidate may wait at each step.
 * The company sets them in Settings → Recruitment SLAs; the bottleneck detector and the health score
 * both read them from here. No database here: services load the company's settings.
 */
export type RecruitmentSla = {
  screeningDays: number;
  assessmentDays: number;
  technicalInterviewDays: number;
  hrInterviewDays: number;
  offerApprovalDays: number;
  offerAcceptanceDays: number;
  candidateResponseDays: number;
  statusUpdateDays: number;
};
export type SlaKey = keyof RecruitmentSla;

export const DEFAULT_SLA: RecruitmentSla = {
  screeningDays: 3, assessmentDays: 5, technicalInterviewDays: 4, hrInterviewDays: 3, offerApprovalDays: 5,
  offerAcceptanceDays: 7, candidateResponseDays: 2, statusUpdateDays: 7,
};

/** The settings form, in the order a candidate meets them. Safe to import in client components. */
export const SLA_FIELDS: { key: SlaKey; label: string; hint: string }[] = [
  { key: "screeningDays", label: "Application screening", hint: "New applications reviewed by a recruiter" },
  { key: "assessmentDays", label: "Assessment", hint: "Assessment completed and evaluated" },
  { key: "technicalInterviewDays", label: "Technical interview", hint: "Shortlisted candidates interviewed, rounds 1 and 2" },
  { key: "hrInterviewDays", label: "HR interview", hint: "HR round held and decided" },
  { key: "offerApprovalDays", label: "Offer approval", hint: "Selected candidates' offers approved and sent" },
  { key: "offerAcceptanceDays", label: "Offer acceptance", hint: "Candidate decides on an offer without its own expiry date" },
  { key: "candidateResponseDays", label: "Reply to candidates", hint: "A candidate's message answered" },
  { key: "statusUpdateDays", label: "Candidate status update", hint: "Longest an active candidate goes without an update" },
];
export const SLA_MIN = 1;
export const SLA_MAX = 60;

/** The company's SLAs, with the defaults for any it hasn't set. */
export function slaOf(saved?: Partial<RecruitmentSla> | null): RecruitmentSla {
  const out = { ...DEFAULT_SLA };
  for (const k of Object.keys(DEFAULT_SLA) as SlaKey[]) {
    const v = saved?.[k];
    if (typeof v === "number" && Number.isInteger(v) && v >= SLA_MIN && v <= SLA_MAX) out[k] = v;
  }
  return out;
}

/**
 * The SLA a stage is measured against. OFFER_RELEASED waits on the candidate (offer acceptance, measured
 * from the offer itself); On hold, Hired, Rejected and Withdrawn have none.
 */
export const STAGE_SLA: Partial<Record<ApplicationStage, SlaKey>> = {
  NEW: "screeningDays", SCREENING: "screeningDays",
  SHORTLISTED: "technicalInterviewDays", INTERVIEW_1: "technicalInterviewDays", INTERVIEW_2: "technicalInterviewDays",
  ASSESSMENT: "assessmentDays",
  HR_INTERVIEW: "hrInterviewDays",
  SELECTED: "offerApprovalDays",
  OFFER_RELEASED: "offerAcceptanceDays",
};
/** Stages whose time limit runs from when the candidate entered them (an offer's runs from the offer). */
export const LIMITED_STAGES = (Object.keys(STAGE_SLA) as ApplicationStage[]).filter((s) => s !== "OFFER_RELEASED");

export function stageSlaDays(stage: ApplicationStage, sla: RecruitmentSla): number | null {
  const k = STAGE_SLA[stage];
  return k ? sla[k] : null;
}

/** `days` business days after `from`: a Friday-evening application is due on Wednesday evening with a 3-day SLA. */
export const businessDue = (from: Date, days: number) => addBusinessDays(from, days);

/** Whole business days from `from` to `to` (0 when `to` is earlier). */
export function businessDaysBetween(from: Date, to: Date) {
  return Math.max(0, differenceInBusinessDays(to, from));
}

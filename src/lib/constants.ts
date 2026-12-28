import type { ApplicationStage, InterviewRound, PartnershipStage } from "@prisma/client";

export const STAGE_LABEL: Record<ApplicationStage, string> = {
  NEW: "New Application",
  SCREENING: "Screening",
  SHORTLISTED: "Shortlisted",
  ASSESSMENT: "Assessment",
  INTERVIEW_1: "Interview Round 1",
  INTERVIEW_2: "Interview Round 2",
  HR_INTERVIEW: "HR Interview",
  SELECTED: "Selected",
  OFFER_RELEASED: "Offer Released",
  HIRED: "Hired",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  ON_HOLD: "On Hold",
};

/** Company pipeline columns, in order. */
export const PIPELINE: ApplicationStage[] = [
  "NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2",
  "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "HIRED",
];
export const SIDE_STAGES: ApplicationStage[] = ["ON_HOLD", "REJECTED", "WITHDRAWN"];
export const ACTIVE_STAGES: ApplicationStage[] = [
  "NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "ON_HOLD",
];
export const TERMINAL_STAGES: ApplicationStage[] = ["HIRED", "WITHDRAWN"];

/**
 * Stages a recruiter may move a candidate into by hand (drag & drop / status menu).
 * OFFER_RELEASED and HIRED can also be reached through the offer flow (sending an offer, confirming joining);
 * WITHDRAWN only by the student.
 */
export const RECRUITER_MOVABLE: ApplicationStage[] = [
  "NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "ON_HOLD", "REJECTED", "HIRED",
];

export function canRecruiterMove(from: ApplicationStage, to: ApplicationStage): { ok: boolean; reason?: string } {
  if (from === to) return { ok: false, reason: "Candidate is already in this stage" };
  if (TERMINAL_STAGES.includes(from)) return { ok: false, reason: `${STAGE_LABEL[from]} applications cannot be moved` };
  if (to === "WITHDRAWN") return { ok: false, reason: "Only the candidate can withdraw an application" };
  if (!RECRUITER_MOVABLE.includes(to)) return { ok: false, reason: "Stage not allowed" };
  return { ok: true };
}

/** Student-facing CRM stages */
export const STUDENT_STAGES = [
  "SAVED", "APPLIED", "UNDER_REVIEW", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED",
  "SELECTED", "OFFER_RECEIVED", "HIRED", "REJECTED", "WITHDRAWN",
] as const;
export type StudentStage = (typeof STUDENT_STAGES)[number];

export const STUDENT_STAGE_LABEL: Record<StudentStage, string> = {
  SAVED: "Saved", APPLIED: "Application submitted", UNDER_REVIEW: "Under review", SHORTLISTED: "Shortlisted", ASSESSMENT: "Pending assessment",
  INTERVIEW_SCHEDULED: "Interview scheduled", INTERVIEW_COMPLETED: "Interview completed", SELECTED: "Selected",
  OFFER_RECEIVED: "Offer received", HIRED: "Hired", REJECTED: "Not selected", WITHDRAWN: "Withdrawn",
};

/** Still in progress on the student's side: the same applications as ACTIVE_STAGES, so the tracker agrees with the dashboard's count. */
export const isActiveStudentStage = (stage: StudentStage) => !["SAVED", "HIRED", "REJECTED", "WITHDRAWN"].includes(stage);

/** The same stages as steps of an application's history: an assessment that is over is no longer pending. */
export const STUDENT_STEP_LABEL: Record<StudentStage, string> = { ...STUDENT_STAGE_LABEL, ASSESSMENT: "Assessment" };

export function toStudentStage(stage: ApplicationStage, hasUpcomingInterview: boolean): StudentStage {
  switch (stage) {
    case "NEW": return "APPLIED";
    case "SCREENING":
    case "ON_HOLD": return "UNDER_REVIEW";
    case "SHORTLISTED": return "SHORTLISTED";
    case "ASSESSMENT": return hasUpcomingInterview ? "INTERVIEW_SCHEDULED" : "ASSESSMENT";
    case "INTERVIEW_1":
    case "INTERVIEW_2":
    case "HR_INTERVIEW": return hasUpcomingInterview ? "INTERVIEW_SCHEDULED" : "INTERVIEW_COMPLETED";
    case "SELECTED": return "SELECTED";
    case "OFFER_RELEASED": return "OFFER_RECEIVED";
    case "HIRED": return "HIRED";
    case "REJECTED": return "REJECTED";
    case "WITHDRAWN": return "WITHDRAWN";
  }
}

export const ROUND_TO_STAGE: Record<InterviewRound, ApplicationStage> = {
  ASSESSMENT: "ASSESSMENT", ROUND_1: "INTERVIEW_1", ROUND_2: "INTERVIEW_2", HR: "HR_INTERVIEW",
};
export const ROUND_LABEL: Record<InterviewRound, string> = {
  ASSESSMENT: "Assessment", ROUND_1: "Interview Round 1", ROUND_2: "Interview Round 2", HR: "HR Interview",
};

export const PARTNERSHIP_STAGES: PartnershipStage[] = [
  "PROSPECT", "CONTACTED", "MEETING_SCHEDULED", "DISCUSSION", "MOU_PENDING", "ACTIVE_PARTNER", "INACTIVE",
];

/** What a support ticket is about. The form asks for it, and the admin's support queues are grouped by it. Unset = GENERAL. */
export const TICKET_CATEGORIES = ["GENERAL", "ACCOUNT", "JOB_DISPUTE", "DATA_CORRECTION", "INTERVIEW", "BILLING", "DATA_REQUEST"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export const TICKET_CATEGORY_LABEL: Record<TicketCategory, string> = {
  GENERAL: "General question", ACCOUNT: "Account or sign-in", JOB_DISPUTE: "Job posting or application", DATA_CORRECTION: "Correct my data",
  INTERVIEW: "Interview scheduling", BILLING: "Plan, refund or credit", DATA_REQUEST: "Export or delete my data",
};

export const ORG_ROLES_COMPANY = ["OWNER", "ADMIN", "HR_MANAGER", "RECRUITER", "INTERVIEWER"] as const;
/** What a company's team roles are called on screen. */
export const COMPANY_ROLE_LABEL: Record<string, string> = { OWNER: "Owner", ADMIN: "Company Administrator", HR_MANAGER: "HR Manager", RECRUITER: "Recruiter", INTERVIEWER: "Interviewer" };
export const ORG_ROLES_COLLEGE = ["OWNER", "ADMIN", "PLACEMENT_OFFICER", "FACULTY"] as const;

export const FILE_RULES = {
  resume: { maxBytes: 5 * 1024 * 1024, types: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], ext: [".pdf", ".docx"] },
  image: { maxBytes: 3 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp"], ext: [".png", ".jpg", ".jpeg", ".webp"] },
  document: {
    maxBytes: 10 * 1024 * 1024,
    types: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    ext: [".pdf", ".docx", ".png", ".jpg", ".jpeg", ".pptx"],
  },
} as const;
export type FileKind = keyof typeof FILE_RULES;

/** Inbox messages: documents use FILE_RULES.document; the total stays under the server-action body limit (12 MB). */
export const INBOX_LIMITS = { attachments: 5, totalBytes: 10 * 1024 * 1024, length: 5000 } as const;

/** How long before an interview a candidate can still ask to move it. */
export const RESCHEDULE_REQUEST_CUTOFF_HOURS = 2;

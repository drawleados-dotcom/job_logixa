import type { ApplicationStage } from "@prisma/client";

/** The pipeline board's columns and the hiring stages each one holds (a company's own stages follow theirs). */
export const BOARD_COLUMNS: { key: string; label: string; stages: ApplicationStage[] }[] = [
  { key: "applied", label: "Applied", stages: ["NEW"] },
  { key: "screening", label: "Screening", stages: ["SCREENING", "SHORTLISTED"] },
  { key: "assessment", label: "Assessment", stages: ["ASSESSMENT"] },
  { key: "interview", label: "Interview", stages: ["INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW"] },
  { key: "offer", label: "Offer", stages: ["SELECTED", "OFFER_RELEASED"] },
];

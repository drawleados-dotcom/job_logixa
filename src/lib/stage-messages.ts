import type { ApplicationStage, StageMessageKind } from "@prisma/client";
import { z } from "zod";
import { INBOX_LIMITS } from "./constants";

/**
 * Messages a company sends a candidate when moving them to a stage (Templates → Stage messages).
 * Shortlisted, Selected, Offer Released, Hired and Rejected are a message only; Assessment, Interview and HR Interview
 * also carry a link (shown as a button) and/or a document, and need at least one of the two. Hired, the
 * welcome, is also sent when confirming that the candidate joined. Safe for client code.
 */
export type StageMessageConfig = {
  kind: StageMessageKind;
  title: string;
  stages: ApplicationStage[];
  /** Needs a link or a document (or both). */
  attach: boolean;
  linkLabel: string;
  body: string;
};

export const STAGE_MESSAGES: StageMessageConfig[] = [
  {
    kind: "SHORTLISTED", title: "Shortlisted", stages: ["SHORTLISTED"], attach: false, linkLabel: "",
    body: "Hi {{candidateName}},\n\nGood news: you have been shortlisted for the {{jobTitle}} role at {{companyName}}. We'll be in touch soon with the next steps.\n\nRegards,\n{{companyName}} hiring team",
  },
  {
    kind: "ASSESSMENT", title: "Assessment", stages: ["ASSESSMENT"], attach: true, linkLabel: "Start assessment",
    body: "Hi {{candidateName}},\n\nThe next step for the {{jobTitle}} role is an assessment. Please complete it using the details below.\n\nAll the best,\n{{companyName}} hiring team",
  },
  {
    kind: "INTERVIEW", title: "Interview", stages: ["INTERVIEW_1", "INTERVIEW_2"], attach: true, linkLabel: "Join interview",
    body: "Hi {{candidateName}},\n\nWe'd like to invite you to an interview for the {{jobTitle}} role. Please find the details below.\n\nRegards,\n{{companyName}} hiring team",
  },
  {
    kind: "HR_INTERVIEW", title: "HR Interview", stages: ["HR_INTERVIEW"], attach: true, linkLabel: "Join HR interview",
    body: "Hi {{candidateName}},\n\nYou're through to the HR interview for the {{jobTitle}} role. Please find the details below.\n\nRegards,\n{{companyName}} hiring team",
  },
  {
    kind: "SELECTED", title: "Selected", stages: ["SELECTED"], attach: false, linkLabel: "",
    body: "Hi {{candidateName}},\n\nCongratulations! You have been selected for the {{jobTitle}} role at {{companyName}}. Thank you for the effort you put into every step.\n\nWe'll be in touch soon about your offer and the next steps.\n\nRegards,\n{{companyName}} hiring team",
  },
  {
    kind: "OFFER_RELEASED", title: "Offer Released", stages: ["OFFER_RELEASED"], attach: false, linkLabel: "",
    body: "Hi {{candidateName}},\n\nWe're pleased to offer you the {{jobTitle}} role at {{companyName}}! Your offer has been released.\n\nPlease review the offer details, and reply to this message if you have any questions. We'd love to have you on the team.\n\nRegards,\n{{companyName}} hiring team",
  },
  {
    kind: "HIRED", title: "Hired", stages: ["HIRED"], attach: false, linkLabel: "",
    body: "Hi {{candidateName}},\n\nWelcome to {{companyName}}! We're delighted to have you on the team as our new {{jobTitle}}.\n\nYou earned this, and we're looking forward to working with you and seeing you grow here. If you need anything as you settle in, just reply to this message.\n\nOnce again, congratulations and welcome aboard!\n\nWarm regards,\n{{companyName}} team",
  },
  {
    kind: "REJECTED", title: "Rejected", stages: ["REJECTED"], attach: false, linkLabel: "",
    body: "Hi {{candidateName}},\n\nThank you for your interest in the {{jobTitle}} role at {{companyName}} and for the time you gave us. After careful consideration, we won't be moving forward with your application this time.\n\nWe wish you the very best,\n{{companyName}} hiring team",
  },
];

export const PLACEHOLDERS = ["candidateName", "jobTitle", "companyName"] as const;

export const messageConfigFor = (stage: ApplicationStage) => STAGE_MESSAGES.find((m) => m.stages.includes(stage)) ?? null;
export const messageConfig = (kind: StageMessageKind) => STAGE_MESSAGES.find((m) => m.kind === kind)!;

export function fillPlaceholders(text: string, vars: Partial<Record<(typeof PLACEHOLDERS)[number], string>>) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (all, k: string) => vars[k as keyof typeof vars] ?? all);
}

/** A template as the company keeps it (or the built-in wording until someone saves one). */
export type StageTemplate = {
  kind: StageMessageKind;
  body: string;
  linkUrl: string | null;
  linkLabel: string | null;
  document: { name: string; key: string; mimeType: string; size: number } | null;
  saved: boolean;
  updatedAt: Date | null;
};

const httpUrl = z.string().trim().max(500).refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v), "Use a full link starting with https://");

/** The text fields of a template, or of a message about to be sent. */
export const stageMessageFields = z.object({
  body: z.string().trim().min(1, "Write the message").max(INBOX_LIMITS.length, `A message can be up to ${INBOX_LIMITS.length} characters`),
  linkUrl: httpUrl.optional().default(""),
  linkLabel: z.string().trim().max(40, "Keep the button text to 40 characters").optional().default(""),
});

export const ATTACH_REQUIRED = "Add a link or a document (or both)";

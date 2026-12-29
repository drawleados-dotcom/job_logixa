import { z } from "zod";
import { optStr, optUrl } from "./org";
import { currentZoneName, DEFAULT_TIME_ZONE } from "../calendar-days";
import { optDate, optInt } from "./student";

export const interviewSchema = z
  .object({
    applicationId: z.string().min(1, "Select a candidate"),
    round: z.enum(["ASSESSMENT", "ROUND_1", "ROUND_2", "HR"]),
    scheduledAt: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Pick a date and time" })),
    durationMinutes: z.preprocess((v) => (v === "" || v == null ? 45 : Number(v)), z.number().int().min(10).max(480)),
    mode: z.enum(["ONLINE", "ONSITE", "PHONE", "CAMPUS"]),
    timezone: z.string().trim().min(3).max(60).default(DEFAULT_TIME_ZONE).transform(currentZoneName),
    meetingLink: optUrl,
    venue: optStr(300),
    instructions: optStr(3000),
    panelistIds: z.array(z.string()).max(10).default([]),
  })
  .refine((v) => v.scheduledAt > new Date(), { path: ["scheduledAt"], message: "Interview must be in the future" })
  .refine((v) => v.mode !== "ONLINE" || !!v.meetingLink, { path: ["meetingLink"], message: "Add a meeting link for online interviews" })
  .refine((v) => !["ONSITE", "CAMPUS"].includes(v.mode) || !!v.venue, { path: ["venue"], message: "Add a venue for in-person / campus interviews" })
  .refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v.timezone }); return true; } catch { return false; } }, { path: ["timezone"], message: "Unknown time zone" });
export type InterviewInput = z.input<typeof interviewSchema>;

export const rescheduleSchema = z
  .object({
    scheduledAt: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Pick a date and time" })),
    durationMinutes: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().min(10).max(480).optional()),
    meetingLink: optUrl,
    venue: optStr(300),
    reason: optStr(500),
  })
  .refine((v) => v.scheduledAt > new Date(), { path: ["scheduledAt"], message: "New time must be in the future" });

/** A candidate asking to move an interview: one to three times that suit them, and why. */
export const rescheduleRequestSchema = z.object({
  times: z.preprocess(
    (v) => (Array.isArray(v) ? v.filter(Boolean).map((t) => new Date(t as string)) : v),
    z.array(z.date().refine((d) => !Number.isNaN(d.getTime()) && d > new Date(), "Pick a time in the future")).min(1, "Suggest at least one time").max(3),
  ),
  reason: z.string().trim().min(5, "Tell the employer why you need a new time").max(500),
});
export type RescheduleRequestInput = z.input<typeof rescheduleRequestSchema>;

export const feedbackSchema = z.object({
  score: z.preprocess((v) => Number(v), z.number().int().min(1).max(10)),
  recommendation: z.enum(["STRONG_HIRE", "HIRE", "HOLD", "NO_HIRE"]),
  strengths: optStr(3000),
  weaknesses: optStr(3000),
  comments: optStr(5000),
  sharedWithCandidate: z.boolean().default(false),
});

export const offerSchema = z.object({
  applicationId: z.string().min(1, "Select a candidate"),
  title: z.string().trim().min(2).max(150),
  salary: z.preprocess((v) => Number(v), z.number().int().positive("Salary must be positive")),
  currency: z.string().trim().length(3).default("INR"),
  bonus: optInt(0),
  joiningDate: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Joining date is required" })),
  location: optStr(150),
  notes: optStr(5000),
  expiresAt: optDate,
  templateId: optStr(40),
});
export type OfferInput = z.input<typeof offerSchema>;

export const outcomeSchema = z.object({ outcome: z.enum(["PASS", "HOLD", "FAIL"]), note: optStr(1000) });

export const offerTemplateSchema = z.object({
  name: z.string().trim().min(2, "Name the template").max(100),
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(40, "Write the letter body (at least 40 characters)").max(20000),
});
export type OfferTemplateInput = z.input<typeof offerTemplateSchema>;

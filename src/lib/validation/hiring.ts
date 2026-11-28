import { z } from "zod";
import { optStr, optUrl } from "./org";
import { optDate, optInt } from "./student";

export const interviewSchema = z
  .object({
    applicationId: z.string().min(1),
    round: z.enum(["ASSESSMENT", "ROUND_1", "ROUND_2", "HR"]),
    scheduledAt: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Pick a date and time" })),
    durationMinutes: z.preprocess((v) => (v === "" || v == null ? 45 : Number(v)), z.number().int().min(10).max(480)),
    mode: z.enum(["ONLINE", "ONSITE", "PHONE"]),
    meetingLink: optUrl,
    venue: optStr(300),
    instructions: optStr(3000),
    panelistIds: z.array(z.string()).max(10).default([]),
  })
  .refine((v) => v.scheduledAt > new Date(), { path: ["scheduledAt"], message: "Interview must be in the future" })
  .refine((v) => v.mode !== "ONLINE" || !!v.meetingLink, { path: ["meetingLink"], message: "Add a meeting link for online interviews" })
  .refine((v) => v.mode !== "ONSITE" || !!v.venue, { path: ["venue"], message: "Add a venue for onsite interviews" });
export type InterviewInput = z.input<typeof interviewSchema>;

export const rescheduleSchema = z
  .object({
    scheduledAt: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date()),
    durationMinutes: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().min(10).max(480).optional()),
    meetingLink: optUrl,
    venue: optStr(300),
    reason: optStr(500),
  })
  .refine((v) => v.scheduledAt > new Date(), { path: ["scheduledAt"], message: "New time must be in the future" });

export const feedbackSchema = z.object({
  score: z.preprocess((v) => Number(v), z.number().int().min(1).max(10)),
  recommendation: z.enum(["STRONG_HIRE", "HIRE", "HOLD", "NO_HIRE"]),
  strengths: optStr(3000),
  weaknesses: optStr(3000),
  comments: optStr(5000),
  sharedWithCandidate: z.boolean().default(false),
});

export const offerSchema = z.object({
  applicationId: z.string().min(1),
  title: z.string().trim().min(2).max(150),
  salary: z.preprocess((v) => Number(v), z.number().int().positive("Salary must be positive")),
  currency: z.string().trim().length(3).default("INR"),
  bonus: optInt(0),
  joiningDate: z.preprocess((v) => (v ? new Date(v as string) : undefined), z.date({ required_error: "Joining date is required" })),
  location: optStr(150),
  notes: optStr(5000),
  expiresAt: optDate,
});
export type OfferInput = z.input<typeof offerSchema>;

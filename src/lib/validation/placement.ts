import { z } from "zod";

/** Placement announcement from a college (or platform-wide from admins). */
export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Add a title").max(150),
  body: z.string().trim().min(10, "Write the announcement").max(5000),
  departmentIds: z.preprocess((v) => (v === false || v == null ? [] : Array.isArray(v) ? v : [v]), z.array(z.string()).max(50)).optional().default([]),
  graduationYears: z.preprocess((v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((s) => Number(String(s).trim())).filter((n) => n > 1900), z.array(z.number().int())).optional().default([]),
  notify: z.boolean().optional().default(true),
  /** Platform announcements only: who gets it. */
  audience: z.enum(["ALL", "STUDENT", "COMPANY", "COLLEGE"]).optional().default("STUDENT"),
});
export type AnnouncementInput = z.input<typeof announcementSchema>;

const optInt = z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? null : Number(v)), z.number().int().min(0).max(100_000_000).nullable());

/** A college's placement policy for its own students. Empty = no rule. */
export const placementPolicySchema = z.object({
  maxOffersPerStudent: optInt,
  blockAfterPlacement: z.boolean().default(false),
  dreamOfferMinSalary: optInt,
  maxActiveApplications: optInt,
  minCgpa: z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? null : Number(v)), z.number().min(0).max(10).nullable()),
  maxBacklogs: optInt,
});
export type PlacementPolicyInput = z.input<typeof placementPolicySchema>;

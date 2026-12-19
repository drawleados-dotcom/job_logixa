import { z } from "zod";
import { TICKET_CATEGORIES } from "../constants";
import { SLA_FIELDS, SLA_MAX, SLA_MIN, type SlaKey } from "../recruitment-sla";
import { NOTIFICATION_KEYS, type NotificationKind } from "../notification-prefs";

const optStr = (max = 300) => z.string().trim().max(max).optional().or(z.literal("").transform(() => undefined));
const optUrl = z.string().trim().url("Enter a valid URL (https://…)").optional().or(z.literal("").transform(() => undefined));
const optEmail = z.string().trim().toLowerCase().email().optional().or(z.literal("").transform(() => undefined));

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2).max(150),
  website: optUrl,
  industry: z.string().trim().min(2, "Select an industry").max(100),
  companySize: z.string().trim().min(1, "Select company size"),
  description: z.string().trim().min(20, "Describe the company in at least 20 characters").max(5000),
  address: optStr(300),
  city: z.string().trim().min(2, "City is required").max(100),
  state: optStr(100),
  country: z.string().trim().min(2).max(100),
  phone: optStr(30),
  officialEmail: z.string().trim().toLowerCase().email(),
  hrContactName: z.string().trim().min(2, "HR contact is required").max(100),
  hrContactDesignation: z.string().trim().min(2, "HR contact designation is required").max(100),
  hrContactEmail: z.string().trim().toLowerCase().email(),
  hrContactPhone: z.string().trim().regex(/^\+?[0-9][0-9\s\-()]{7,18}$/, "Enter a valid phone number"),
  registrationId: optStr(60), // CIN / GSTIN (where applicable)
  // Authorized representative declaration (required to complete onboarding)
  declarationName: optStr(100),
  acceptDeclaration: z.boolean().optional(),
});
export type CompanyProfileInput = z.infer<typeof companyProfileSchema>;

export const collegeProfileSchema = z.object({
  name: z.string().trim().min(2).max(150),
  website: optUrl,
  description: optStr(5000),
  address: optStr(300),
  city: z.string().trim().min(2).max(100),
  state: optStr(100),
  country: z.string().trim().min(2).max(100),
  phone: optStr(30),
  officialEmail: z.string().trim().toLowerCase().email(),
  accreditation: optStr(200),
  universityAffiliation: optStr(200),
  placementPhone: optStr(30),
  establishedYear: z.coerce.number().int().min(1800).max(2100).optional().or(z.literal("").transform(() => undefined)),
  placementOfficer: z.string().trim().min(2, "Placement officer name is required").max(100),
  placementEmail: z.string().trim().toLowerCase().email(),
  departments: optStr(2000), // onboarding only: "Computer Science:CSE, Mechanical:ME"
});
export type CollegeProfileInput = z.infer<typeof collegeProfileSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["ADMIN", "HR_MANAGER", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]),
});
export const memberRoleSchema = z.object({ memberId: z.string(), role: z.enum(["OWNER", "ADMIN", "HR_MANAGER", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]) });
export const ticketSchema = z.object({ subject: z.string().trim().min(4).max(150), body: z.string().trim().min(10).max(5000), priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"), category: z.enum(TICKET_CATEGORIES).default("GENERAL") });

/** Settings → Recruitment SLAs: business days per step (lib/recruitment-sla.ts). */
const slaDays = z.coerce.number({ invalid_type_error: "Enter a number of days" }).int("Whole days only").min(SLA_MIN, `At least ${SLA_MIN} day`).max(SLA_MAX, `At most ${SLA_MAX} days`);
export const recruitmentSlaSchema = z.object(Object.fromEntries(SLA_FIELDS.map((f) => [f.key, slaDays])) as Record<SlaKey, typeof slaDays>);
export type RecruitmentSlaInput = z.input<typeof recruitmentSlaSchema>;

/** Settings → Company Profile & Branding: what students see about the company. */
export const brandingSchema = z.object({
  description: z.string().trim().min(20, "Describe the company in at least 20 characters").max(5000),
  mission: optStr(3000),
  culture: optStr(3000),
  employeeStories: z.array(z.object({ name: z.string().trim().min(2, "Name is required").max(80), role: optStr(80), story: z.string().trim().min(10, "Write at least 10 characters").max(1000) })).max(6, "Up to 6 stories"),
  internshipPrograms: z.array(z.object({ title: z.string().trim().min(2, "Title is required").max(120), duration: optStr(60), description: optStr(1000) })).max(6, "Up to 6 programs"),
});
export type BrandingInput = z.input<typeof brandingSchema>;

/** Settings → Notifications: the kinds turned on (the rest are muted). */
export const notificationPrefsSchema = z.object({ enabled: z.array(z.enum(NOTIFICATION_KEYS as [NotificationKind, ...NotificationKind[]])) });

export { optStr, optUrl, optEmail };

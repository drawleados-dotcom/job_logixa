import { z } from "zod";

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
  role: z.enum(["ADMIN", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]),
});
export const memberRoleSchema = z.object({ memberId: z.string(), role: z.enum(["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER", "PLACEMENT_OFFICER", "FACULTY"]) });
export const ticketSchema = z.object({ subject: z.string().trim().min(4).max(150), body: z.string().trim().min(10).max(5000), priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM") });
export { optStr, optUrl, optEmail };

import { DEFAULT_RESUME_TEMPLATE, RESUME_KIND_IDS } from "../resume-templates";
import { z } from "zod";
import { PROJECT_STATUS_IDS, PROJECT_TYPE_IDS } from "../projects";
import { optStr, optUrl } from "./org";
import { isGitHubUrl, isHttpUrl, isLinkedInUrl } from "../profile-strength";
import { codingHandle } from "../profile-links";

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (Array.isArray(v) ? v : (v ?? "").split(",")).map((s) => s.trim()).filter(Boolean).slice(0, 50));
const optInt = (min = 0, max = 1e9) => z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().int().min(min).max(max).optional());
const optNum = (min = 0, max = 1e9) => z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().min(min).max(max).optional());
// A date field whose typed text is not a whole, real date sends a value new Date() can't read.
const optDate = z.preprocess(
  (v) => (v === "" || v == null ? undefined : new Date(v as string)),
  z.date({ errorMap: (issue, ctx) => ({ message: issue.code === "invalid_date" ? "Enter a real date as dd-mm-yyyy" : ctx.defaultError }) }).optional(),
);

export { list, optInt, optNum, optDate };

export const studentOnboardingSchema = z.object({
  headline: z.string().trim().min(3, "Add a short headline").max(120),
  city: optStr(100),
  country: optStr(100),
  collegeId: optStr(40),
  departmentId: optStr(40),
  rollNumber: optStr(40),
  graduationYear: optInt(1980, 2100),
  cgpa: optNum(0, 10),
  activeBacklogs: optInt(0, 50),
  skills: list.refine((v) => v.length > 0, "Add at least one skill"),
  preferredRoles: list,
  preferredLocations: list,
  availability: z.enum(["IMMEDIATE", "AFTER_GRADUATION", "NOTICE_PERIOD", "FROM_DATE"]).optional().or(z.literal("").transform(() => undefined)),
  linkedinUrl: optUrl,
  githubUrl: optUrl,
});

/** The fields personal details (and the Links dialog) can send; personalSchema adds the link checks. */
export const personalFields = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100).optional(),
  headline: optStr(120),
  bio: optStr(2000),
  phone: optStr(30),
  dateOfBirth: optDate,
  gender: optStr(30),
  addressLine: optStr(200),
  city: optStr(100),
  state: optStr(100),
  pincode: optStr(12),
  country: optStr(100),
  linkedinUrl: optUrl,
  githubUrl: optUrl,
  websiteUrl: optUrl,
  // Saved as the student's coding profiles (CODING_LINKS)
  hackerrankUrl: optUrl,
  leetcodeUrl: optUrl,
  fresher: z.boolean().optional(),
});
export const personalSchema = personalFields.superRefine((v, ctx) => {
  if (v.linkedinUrl && !isLinkedInUrl(v.linkedinUrl)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["linkedinUrl"], message: "Enter your LinkedIn profile URL (linkedin.com/in/…)" });
  if (v.githubUrl && !isGitHubUrl(v.githubUrl)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["githubUrl"], message: "Enter your GitHub URL (github.com/…)" });
  if (v.websiteUrl && !isHttpUrl(v.websiteUrl)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["websiteUrl"], message: "Enter a valid URL (https://…)" });
  if (v.hackerrankUrl && !codingHandle("HackerRank", v.hackerrankUrl)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["hackerrankUrl"], message: "Enter your HackerRank profile URL (hackerrank.com/profile/…)" });
  if (v.leetcodeUrl && !codingHandle("LeetCode", v.leetcodeUrl)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["leetcodeUrl"], message: "Enter your LeetCode profile URL (leetcode.com/u/…)" });
});

export const academicSchema = z.object({
  collegeId: optStr(40),
  collegeName: optStr(200),
  collegeCity: optStr(200),
  university: optStr(200),
  degree: optStr(60),
  branch: optStr(120),
  departmentId: optStr(40),
  courseId: optStr(40),
  rollNumber: optStr(40),
  enrollmentYear: optInt(1980, 2100),
  graduationYear: optInt(1980, 2100),
  cgpa: optNum(0, 10),
  percentage10: optNum(0, 100),
  percentage12: optNum(0, 100),
  activeBacklogs: optInt(0, 50),
});

/** My Profile → Job preferences; Find Jobs recommends jobs from these (see services/job-match). */
export const preferencesSchema = z.object({
  skills: list,
  preferredRoles: list,
  preferredLocations: list,
  preferredWorkModes: z.array(z.enum(["REMOTE", "HYBRID", "ONSITE"])).optional().default([]),
  preferredJobTypes: z.array(z.enum(["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"])).optional().default([]),
  expectedSalaryMin: optInt(0),
  expectedSalaryMax: optInt(0),
  totalExperienceYears: optNum(0, 60),
  availability: z.enum(["IMMEDIATE", "AFTER_GRADUATION", "NOTICE_PERIOD", "FROM_DATE"]).optional().or(z.literal("").transform(() => undefined)),
  availableFrom: optDate,
}).refine((v) => v.expectedSalaryMin == null || v.expectedSalaryMax == null || v.expectedSalaryMin <= v.expectedSalaryMax, { path: ["expectedSalaryMax"], message: "Max must be ≥ min" });

export const SKILL_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"] as const;
export const skillsSchema = z.object({
  skills: z.array(z.object({
    name: z.string().trim().min(1, "Name the skill").max(60),
    level: z.enum(SKILL_LEVELS).default("INTERMEDIATE"),
    category: z.enum(["TECHNICAL", "TOOL"]).default("TECHNICAL"),
  })).max(60),
});
export const privacySchema = z.object({ shareWithCollege: z.boolean(), openToRecruiters: z.boolean() });

export const educationSchema = z.object({
  id: optStr(40),
  institution: z.string().trim().min(2).max(200),
  degree: z.string().trim().min(2).max(120),
  fieldOfStudy: optStr(120),
  startYear: optInt(1950, 2100),
  endYear: optInt(1950, 2100),
  grade: optStr(30),
});
export const certificationSchema = z.object({
  id: optStr(40),
  name: z.string().trim().min(2).max(200),
  issuer: optStr(200),
  issuedOn: optDate,
  credentialUrl: optUrl,
});
export const EXPERIENCE_KINDS = ["EMPLOYMENT", "INTERNSHIP"] as const;
export const experienceSchema = z.object({
  id: optStr(40),
  kind: z.enum(EXPERIENCE_KINDS).optional().default("EMPLOYMENT"),
  company: z.string().trim().min(2).max(200),
  title: z.string().trim().min(2).max(200),
  location: optStr(120),
  startDate: optDate,
  endDate: optDate,
  current: z.boolean().optional().default(false),
  description: optStr(3000),
});
export const achievementSchema = z.object({ id: optStr(40), title: z.string().trim().min(2).max(200), description: optStr(2000), date: optDate });
export const projectSchema = z.object({
  id: optStr(40),
  title: z.string().trim().min(2).max(150),
  description: optStr(3000),
  githubUrl: optUrl,
  liveUrl: optUrl,
  skills: list,
  published: z.boolean().optional().default(true),
});

/** Add Project. A finished project needs everything the page marks with a star; a draft only its title. */
const projectFields = z.object({
  id: optStr(40),
  title: z.string().trim().min(2, "Give the project a title").max(150),
  projectType: z.enum(PROJECT_TYPE_IDS).optional().or(z.literal("").transform(() => undefined)),
  category: optStr(60),
  role: optStr(100),
  startDate: optDate,
  endDate: optDate,
  status: z.enum(PROJECT_STATUS_IDS).optional().or(z.literal("").transform(() => undefined)),
  skills: list,
  description: optStr(3000),
  contribution: optStr(1000),
  outcome: optStr(1000),
  githubUrl: optUrl,
  liveUrl: optUrl,
  published: z.boolean().default(true),
  onResume: z.boolean().default(true),
  visibleToEmployers: z.boolean().default(false),
});
const datesInOrder = (v: { startDate?: Date; endDate?: Date }, ctx: z.RefinementCtx) => {
  if (v.startDate && v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "The end date is before the start date" });
};
export const projectDraftSchema = projectFields.superRefine(datesInOrder);
export const projectDetailsSchema = projectFields.superRefine((v, ctx) => {
  datesInOrder(v, ctx);
  const need = (field: keyof typeof v, message: string) => { if (!v[field]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message }); };
  need("projectType", "Choose the project type");
  need("category", "Choose a category");
  need("role", "Enter your role");
  need("startDate", "Enter the start date");
  need("status", "Choose the status");
  need("description", "Write a short summary");
  need("contribution", "Say what you did yourself");
  // Work in progress has no end or result yet.
  if (v.status === "COMPLETED") { need("endDate", "Enter the end date"); need("outcome", "Say what came out of it"); }
});

const resumeSections = {
  /** Profile entries left off this resume, and wording used on this resume only, both by the entry's id. */
  exclude: z.array(z.string().max(40)).max(200).optional(),
  texts: z.record(z.string().max(40), z.string().trim().max(3000)).optional(),
  includeEducation: z.boolean().default(true),
  includeExperience: z.boolean().default(true),
  includeProjects: z.boolean().default(true),
  includeCertifications: z.boolean().default(true),
  includeAchievements: z.boolean().default(true),
};
/** What a generated resume says, besides the profile's own sections. All of it is needed before downloading or saving. */
export const resumeDetailsSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().min(7, "Enter your phone number").max(30),
  location: z.string().trim().min(2, "Enter your location").max(100),
  links: z.string().trim().min(3, "Add at least one link").max(300),
  summary: z.string().trim().min(20, "Write a short summary (at least 20 characters)").max(2000),
  skills: z.string().trim().max(1000).refine((s) => s.split(",").some((x) => x.trim()), "Add at least one skill"),
  ...resumeSections,
});
export type ResumeDetails = z.infer<typeof resumeDetailsSchema>;

const draft = (max: number) => z.string().default("").transform((s) => s.trim().slice(0, max));
/** The same details while some are still empty or too long: enough to preview the templates. */
export const resumeDraftSchema = z.object({
  fullName: draft(100), email: draft(254), phone: draft(30), location: draft(300), links: draft(2000), summary: draft(3000), skills: draft(5000),
  ...resumeSections,
});

/** One of the templates the student was offered; the service checks that it still is. */
const resumeTemplate = z.string().min(1).max(60).default(DEFAULT_RESUME_TEMPLATE);
/** Downloading a resume in one of the templates. */
export const resumeDownloadSchema = resumeDetailsSchema.extend({ template: resumeTemplate, kind: z.enum(RESUME_KIND_IDS).default("resume") });
/** Create Resume's Save draft: anything may still be missing. */
export const resumeSaveDraftSchema = z.object({ details: resumeDraftSchema, template: resumeTemplate, kind: z.enum(RESUME_KIND_IDS) });
/** Improve Resume: the wording the student accepted. */
export const improvedResumeSchema = z.object({
  name: z.string().trim().min(2, "Name the new version").max(100),
  summary: z.string().trim().min(20, "Write a short summary (at least 20 characters)").max(2000).optional(),
  texts: z.record(z.string().max(40), z.string().trim().min(3, "Write a few words, or undo this change").max(3000)).default({}),
  makeDefault: z.boolean().default(true),
});
export type ResumeDownloadInput = z.input<typeof resumeDownloadSchema>;
/** Saving it as one of the student's resumes. */
export const resumeBuilderSchema = resumeDownloadSchema.extend({
  name: z.string().trim().min(2, "Name your resume").max(100),
  makeDefault: z.boolean().default(false),
});
export type ResumeBuilderInput = z.input<typeof resumeBuilderSchema>;

export const applySchema = z.object({
  jobId: z.string().min(1),
  resumeId: z.string().min(1, "Select a resume"),
  coverLetter: optStr(5000),
  answers: z.record(z.string(), z.string().max(3000)).default({}),
  documentIds: z.array(z.string().min(1)).max(10).optional().default([]),
  driveId: optStr(40),
});
export type ApplyInput = z.input<typeof applySchema>;

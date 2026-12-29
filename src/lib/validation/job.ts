import { z } from "zod";
import { list, optDate, optInt, optNum } from "./student";
import { optStr } from "./org";
import { deadlinePassed } from "../job-status";

export const jobSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required").max(150),
    requisitionId: optStr(60),
    /** New jobs: true while the Requisition ID is the suggested one, so the server reserves the real next number on save. */
    requisitionAuto: z.boolean().optional(),
    description: z.string().trim().min(30, "Description must be at least 30 characters").max(20000),
    responsibilities: optStr(10000),
    department: optStr(100),
    location: z.string().trim().min(2, "Location is required").max(150),
    workMode: z.enum(["REMOTE", "HYBRID", "ONSITE"]),
    employmentType: z.enum(["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"]),
    experienceMin: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0).max(40)),
    experienceMax: optInt(0, 50),
    salaryMin: optInt(0),
    salaryMax: optInt(0),
    stipend: optInt(0),
    durationMonths: optInt(1, 36),
    currency: z.string().trim().length(3).default("INR"),
    salaryPeriod: z.enum(["YEAR", "MONTH", "HOUR"]).default("YEAR"),
    skills: list,
    preferredSkills: list,
    expectedJoiningDate: optDate,
    hiringStages: list,
    requiredDocuments: z.array(z.enum(["TRANSCRIPT", "MARKSHEET", "CERTIFICATE", "ID_PROOF", "OTHER"])).optional().default([]),
    eligibleDegrees: z.preprocess((v) => (v === false || v == null ? [] : v), z.array(z.string().trim().min(1).max(60)).max(30)).default([]),
    vacancies: z.preprocess((v) => (v === "" || v == null ? 1 : Number(v)), z.number().int().min(1).max(10000)),
    deadline: optDate,
    eligibility: optStr(3000),
    minCgpa: optNum(0, 10),
    maxBacklogs: optInt(0, 50),
    graduationYears: z.preprocess(
      (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((s) => Number(String(s).trim())).filter((n) => n > 1900),
      z.array(z.number().int()),
    ),
    eligibleDepartments: list,
    collegeRestriction: z.enum(["OPEN_TO_ALL", "SELECTED_COLLEGES", "NO_COLLEGE_APPLICANTS"]).default("OPEN_TO_ALL"),
    allowedCollegeIds: z.array(z.string()).optional().default([]),
    questions: z.array(z.object({ question: z.string().trim().min(3).max(500), required: z.boolean().default(true) })).max(15).default([]),
    driveId: optStr(40),
  })
  .refine((v) => v.salaryMin == null || v.salaryMax == null || v.salaryMin <= v.salaryMax, { path: ["salaryMax"], message: "Max salary must be ≥ min" })
  .refine((v) => v.experienceMax == null || v.experienceMin <= v.experienceMax, { path: ["experienceMax"], message: "Max experience must be ≥ min" })
  .refine((v) => !deadlinePassed(v.deadline), { path: ["deadline"], message: "Deadline must be in the future" })
  .refine((v) => v.collegeRestriction !== "SELECTED_COLLEGES" || v.allowedCollegeIds.length > 0, { path: ["allowedCollegeIds"], message: "Pick at least one college" })
  .refine((v) => !v.expectedJoiningDate || !v.deadline || v.expectedJoiningDate >= v.deadline, { path: ["expectedJoiningDate"], message: "Joining date should be after the application deadline" });
export type JobInput = z.input<typeof jobSchema>;

export const jobSearchSchema = z.object({
  q: z.string().optional(),
  company: z.string().optional(),
  location: z.string().optional(),
  department: z.string().optional(),
  skills: z.string().optional(),
  experience: z.coerce.number().int().min(0).max(50).optional().catch(undefined),
  salaryMin: z.coerce.number().int().min(0).max(1_000_000_000).optional().catch(undefined),
  stipendMin: z.coerce.number().int().min(0).max(1_000_000_000).optional().catch(undefined),
  closingWithin: z.coerce.number().int().min(1).max(365).optional().catch(undefined),
  degree: z.string().optional(),
  eligibleOnly: z.string().optional(),
  type: z.enum(["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"]).optional().catch(undefined),
  /** The page searched: Explore jobs lists every type but internships, Internships only those. */
  kind: z.enum(["jobs", "internships"]).optional().catch(undefined),
  mode: z.enum(["REMOTE", "HYBRID", "ONSITE"]).optional().catch(undefined),
  sort: z.enum(["recent", "salary", "deadline", "match"]).optional().catch(undefined),
  /**
   * Students: "all", "eligible" (jobs they can apply to) and "recommended" (the eligible ones that
   * match the skills in their resume) leave out jobs they have applied to; "applied", "rejected" and
   * "withdrawn" list those, by their application.
   */
  view: z.enum(["recommended", "eligible", "all", "applied", "rejected", "withdrawn"]).optional().catch(undefined),
  saved: z.string().optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1).catch(1),
});
export type JobSearch = z.infer<typeof jobSearchSchema>;

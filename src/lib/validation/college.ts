import { z } from "zod";
import { optEmail, optStr, optUrl } from "./org";
import { list, optDate, optInt, optNum } from "./student";

export const departmentSchema = z.object({
  id: optStr(40),
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(1).max(12).transform((s) => s.toUpperCase()),
  headName: optStr(100),
  headEmail: optEmail,
});
export const courseSchema = z.object({
  id: optStr(40),
  departmentId: z.string().min(1, "Select a department"),
  name: z.string().trim().min(2).max(150),
  degree: z.string().trim().min(1).max(50),
  durationYears: z.preprocess((v) => Number(v || 4), z.number().int().min(1).max(7)),
});
export const academicYearSchema = z
  .object({ label: z.string().trim().min(4).max(20), startDate: z.coerce.date(), endDate: z.coerce.date(), isCurrent: z.boolean().default(false) })
  .refine((v) => v.endDate > v.startDate, { path: ["endDate"], message: "End must be after start" });

export const collegeStudentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  departmentId: optStr(40),
  courseId: optStr(40),
  rollNumber: optStr(40),
  enrollmentYear: optInt(1980, 2100),
  graduationYear: optInt(1980, 2100),
  cgpa: optNum(0, 10),
  activeBacklogs: optInt(0, 50),
  phone: optStr(30),
  sendInvite: z.boolean().default(true),
});
export type CollegeStudentInput = z.input<typeof collegeStudentSchema>;

export const collegeStudentUpdateSchema = z.object({
  departmentId: optStr(40),
  courseId: optStr(40),
  rollNumber: optStr(40),
  enrollmentYear: optInt(1980, 2100),
  graduationYear: optInt(1980, 2100),
  cgpa: optNum(0, 10),
  activeBacklogs: optInt(0, 50),
  placementEligible: z.boolean(),
  placementStatus: z.enum(["UNPLACED", "PLACED", "OPTED_OUT"]),
});

export const driveSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    description: optStr(5000),
    driveDate: z.coerce.date(),
    registrationDeadline: optDate,
    venue: optStr(200),
    minCgpa: optNum(0, 10),
    maxBacklogs: optInt(0, 50),
    graduationYears: z.preprocess((v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((s) => Number(String(s).trim())).filter((n) => n > 1900), z.array(z.number().int())),
    departmentIds: z.array(z.string()).default([]),
  })
  .refine((v) => !v.registrationDeadline || v.registrationDeadline <= v.driveDate, { path: ["registrationDeadline"], message: "Registration must close before the drive date" });
export type DriveInput = z.input<typeof driveSchema>;

export const scheduleItemSchema = z.object({
  title: z.string().trim().min(2).max(150),
  startsAt: z.coerce.date(),
  endsAt: optDate,
  venue: optStr(200),
  description: optStr(1000),
});

export const partnershipSchema = z.object({
  id: optStr(40),
  companyId: optStr(40),
  companyName: z.string().trim().min(2).max(150),
  industry: optStr(100),
  contactName: optStr(100),
  contactEmail: optEmail,
  contactPhone: optStr(30),
  type: z.enum(["RECRUITMENT", "INTERNSHIP", "TRAINING", "RESEARCH", "CSR"]),
  stage: z.enum(["PROSPECT", "CONTACTED", "MEETING_SCHEDULED", "DISCUSSION", "MOU_PENDING", "ACTIVE_PARTNER", "INACTIVE"]),
  startDate: optDate,
  expiryDate: optDate,
  lastInteractionAt: optDate,
  nextFollowUpAt: optDate,
  notes: optStr(5000),
});

export const eventSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    type: z.enum(["SEMINAR", "WORKSHOP", "WEBINAR"]),
    description: optStr(5000),
    startsAt: z.coerce.date(),
    endsAt: optDate,
    venue: optStr(200),
    meetingLink: optUrl,
    capacity: optInt(1, 100000),
  })
  .refine((v) => !v.endsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "End must be after start" })
  .refine((v) => v.type !== "WEBINAR" || !!v.meetingLink, { path: ["meetingLink"], message: "Webinars need a meeting link" });

export const speakerSchema = z.object({ name: z.string().trim().min(2).max(100), designation: optStr(100), company: optStr(100), email: optEmail });

export const internshipManualSchema = z.object({
  studentId: z.string().min(1, "Select a student"),
  companyName: z.string().trim().min(2).max(150),
  title: z.string().trim().min(2).max(150),
  startDate: optDate,
  endDate: optDate,
  mentorName: optStr(100),
  mentorEmail: optEmail,
});
export const internshipUpdateSchema = z.object({
  kind: z.enum(["PROGRESS", "MENTOR_FEEDBACK", "NOTE"]),
  body: z.string().trim().min(2).max(3000),
  progress: optInt(0, 100),
  rating: optInt(1, 5),
});
export { list };

import { z } from "zod";
import { optStr } from "./org";
import { phoneError } from "../phone-format";
import { PASSWORD_RULES } from "../password-rules";

const optYear = z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().int().min(1980).max(2100).optional());
export const phoneSchema = z.string().trim().superRefine((v, ctx) => {
  const message = phoneError(v);
  if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
});

export const passwordSchema = z.string().max(128).superRefine((v, ctx) => {
  for (const r of PASSWORD_RULES) if (!r.test(v)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: r.message });
});

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(100),
    email: emailSchema,
    /** Optional only when signing up with a social account (withProvider; the server checks the provider account). */
    password: passwordSchema.optional(),
    withProvider: z.boolean().optional(),
    /** Signing up with email and password: no social account is linked, even if one is waiting. */
    manual: z.boolean().optional(),
    /** Proof that the email was confirmed with the 6-digit code on the sign-up form (lib/auth/email-code). */
    emailProof: optStr(1000),
    accountType: z.enum(["STUDENT", "COMPANY", "COLLEGE"]),
    orgName: z.string().trim().max(150).optional(),
    // Student registration (section 5.1)
    phone: optStr(25),
    collegeId: optStr(40),
    collegeName: optStr(200),
    collegeCity: optStr(200),
    university: optStr(200),
    dateOfBirth: optStr(20), // longer than a date, so a half-typed one (UNFINISHED_DATE) gets the message below
    gender: optStr(30),
    degree: optStr(60),
    branch: optStr(120),
    graduationYear: optYear,
    rollNumber: optStr(40),
    addressLine: optStr(200),
    city: optStr(100),
    state: optStr(100),
    pincode: optStr(12),
    country: optStr(100),
    // Checked in superRefine, not as z.literal(true): a failing literal stops the refinement, which
    // would hide every other missing field until the box is ticked (the sign-up form checks one step
    // at a time and the box is on the last step).
    acceptTerms: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    const need = (path: string, message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    if (v.acceptTerms !== true) need("acceptTerms", "You must accept the terms");
    if (!v.password && !v.withProvider) need("password", "Choose a password");
    if (v.dateOfBirth) {
      const dob = new Date(v.dateOfBirth);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dateOfBirth) || Number.isNaN(dob.getTime()) || dob > new Date() || dob.getFullYear() < 1940) need("dateOfBirth", "Enter a valid date of birth");
    }
    if (v.accountType !== "STUDENT") {
      if (!v.orgName || v.orgName.length < 2) need("orgName", "Organization name is required");
      return;
    }
    if (!v.phone) need("phone", "Mobile number is required");
    else {
      const phoneMessage = phoneError(v.phone);
      if (phoneMessage) need("phone", phoneMessage);
    }
    if (!v.collegeId && !v.collegeName) need("collegeId", "Select your college / university (or type its name)");
    if (v.collegeId && !v.rollNumber) need("rollNumber", "Your college needs your roll number to verify you");
    if (!v.degree) need("degree", "Select your degree / course");
    if (!v.branch) need("branch", "Select your branch / specialization");
    if (!v.graduationYear) need("graduationYear", "Select your graduation year");
    if (!v.city) need("city", "City is required");
    if (!v.state) need("state", "State is required");
    if (!v.pincode) need("pincode", "PIN code is required");
    else if (!/^[A-Za-z0-9 -]{3,10}$/.test(v.pincode)) need("pincode", "Enter a valid PIN / postal code");
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });
export const mfaCodeSchema = z.object({ code: z.string().trim().min(6, "Enter the 6-digit code").max(12) });
export const otpSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") });
export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z
  .object({ token: z.string().min(10), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password"), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
/** First password for an account that signs in with a social account. */
export const setPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const acceptInviteSchema = z
  .object({ token: z.string().min(10), name: z.string().trim().min(2).max(100), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const accountSchema = z.object({ name: z.string().trim().min(2).max(100) });

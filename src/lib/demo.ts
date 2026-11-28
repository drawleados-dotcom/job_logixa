import type { UserRole } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { AppError, ForbiddenError } from "./errors";
import { audit } from "./audit";
import { createSession } from "./auth/service";

export const DEMO_PASSWORD = "Password123";

export type DemoAccount = { email: string; name: string; role: UserRole; group: "Student" | "Company" | "College" | "Admin"; org?: string; story: string };

/** Accounts created by prisma/seed.ts. One-click login is restricted to exactly these emails. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { group: "Student", role: "STUDENT", email: "rahul@student.dev", name: "Rahul Verma", org: "Anna Tech University", story: "Fresh applicant — browse the job board and apply" },
  { group: "Student", role: "STUDENT", email: "priya@student.dev", name: "Priya Sharma", org: "Anna Tech University", story: "Hired at Nimbus Labs — full journey, accepted offer, public portfolio" },
  { group: "Student", role: "STUDENT", email: "meera@student.dev", name: "Meera Krishnan", org: "Anna Tech University", story: "Upcoming interview + ongoing internship with mentor feedback" },
  { group: "Student", role: "STUDENT", email: "ananya@student.dev", name: "Ananya Iyer", org: "Anna Tech University", story: "Has an offer waiting to be accepted or declined" },
  { group: "Student", role: "STUDENT", email: "divya@student.dev", name: "Divya Rao", org: "Anna Tech University", story: "Registered for the campus drive, shortlisted" },
  { group: "Student", role: "STUDENT", email: "sam@student.dev", name: "Sam Thomas", story: "Independent candidate (no college), one rejection" },
  { group: "Student", role: "STUDENT", email: "pending@student.dev", name: "Nikhil Das", org: "Anna Tech University", story: "College verification still pending" },
  { group: "Company", role: "COMPANY", email: "hr@nimbus.dev", name: "Ritika Menon", org: "Nimbus Labs", story: "Owner — ATS pipeline, interviews, offers, interns, analytics" },
  { group: "Company", role: "COMPANY", email: "recruiter@nimbus.dev", name: "Aman Gupta", org: "Nimbus Labs", story: "Recruiter role — assigned candidates" },
  { group: "Company", role: "COMPANY", email: "interviewer@nimbus.dev", name: "Neha Joshi", org: "Nimbus Labs", story: "Interviewer role — panel interviews and feedback" },
  { group: "Company", role: "COMPANY", email: "talent@orbit.dev", name: "Sameer Kapoor", org: "Orbit Fintech", story: "Campus drive participant, offer pending candidate response" },
  { group: "Company", role: "COMPANY", email: "hello@pendingrobotics.dev", name: "Tara Iyer", org: "Pending Robotics", story: "Unverified company — can draft but not publish jobs" },
  { group: "College", role: "COLLEGE", email: "placements@atu.dev", name: "Dr. Kavitha Raman", org: "Anna Tech University", story: "Placement officer — drives, students, partnerships, events, analytics" },
  { group: "College", role: "COLLEGE", email: "tpo@vit.dev", name: "Prof. Arjun Nair", org: "Vidya Institute of Technology", story: "Second college — shows tenant isolation" },
  { group: "Admin", role: "SUPER_ADMIN", email: "admin@logixa.dev", name: "Super Admin", story: "Everything: settings, master data, billing, admin accounts, overrides" },
  { group: "Admin", role: "PLATFORM_ADMIN", email: "ops@logixa.dev", name: "Operations Admin", story: "Platform Admin: approvals, job moderation, support, content — no settings or billing" },
];

/** Creates a session for a seeded demo account. Refuses unless DEMO_LOGIN_ENABLED=true. */
export async function demoLogin(email: string, meta: { ip?: string; userAgent?: string } = {}) {
  if (!env.demoLoginEnabled) throw new ForbiddenError("Demo login is disabled");
  if (env.authProvider !== "local") throw new AppError("Demo login requires AUTH_PROVIDER=local");
  const account = DEMO_ACCOUNTS.find((a) => a.email === email);
  if (!account) throw new ForbiddenError("Not a demo account");
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new AppError("Demo data not found — run `npm run db:seed` first");
  if (user.status === "SUSPENDED") throw new ForbiddenError("This demo account is suspended");
  const token = await createSession(user.id, meta);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ actorId: user.id, action: "user.demo_login", entityType: "User", entityId: user.id, ip: meta.ip });
  return { user, token };
}

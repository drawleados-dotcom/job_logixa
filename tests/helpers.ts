import { db } from "@/lib/db";
import { loadActor, type Actor } from "@/lib/auth/actor";
import { registerAccount, verifyEmail } from "@/lib/auth/service";
import { hashPassword } from "@/lib/auth/password";
import { updateCollegeProfile, updateCompanyProfile } from "@/lib/services/org";
import { setOrgStatus } from "@/lib/services/admin";
import { completeStudentOnboarding } from "@/lib/services/student";

export const PASSWORD = "Passw0rd!";

export async function resetDb() {
  const tables = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

export async function actor(userId: string): Promise<Actor> {
  const a = await loadActor(userId);
  if (!a) throw new Error("actor not found");
  return a;
}

export async function makeAdmin() {
  const u = await db.user.create({ data: { email: "admin@test.local", name: "Root Admin", role: "SUPER_ADMIN", passwordHash: await hashPassword(PASSWORD), emailVerifiedAt: new Date(), onboardedAt: new Date() } });
  return actor(u.id);
}

export async function makeStudent(name: string, email: string, onboarding: Record<string, unknown> = {}) {
  const { user, verification } = await registerAccount({ name, email, password: PASSWORD, accountType: "STUDENT", acceptTerms: true });
  await verifyEmail(verification!.token);
  await completeStudentOnboarding(await actor(user.id), { headline: "CS student", city: "Chennai", country: "India", skills: "React, TypeScript, SQL", preferredRoles: "Software Engineer", graduationYear: 2026, cgpa: 8.2, ...onboarding });
  return actor(user.id);
}

export async function makeCompany(admin: Actor, orgName: string, email: string, verify = true) {
  const { user, verification } = await registerAccount({ name: `${orgName} HR`, email, password: PASSWORD, accountType: "COMPANY", orgName, acceptTerms: true });
  await verifyEmail(verification!.token);
  await updateCompanyProfile(await actor(user.id), {
    name: orgName, industry: "Software", companySize: "51-200", description: "We build great software products for customers.", city: "Bengaluru", country: "India",
    officialEmail: email, hrContactName: "HR Lead", hrContactEmail: email,
  }, { completeOnboarding: true });
  if (verify) await setOrgStatus(admin, (await actor(user.id)).org!.id, "VERIFIED");
  return actor(user.id);
}

export async function makeCollege(admin: Actor, orgName: string, email: string, departments = "Computer Science:CSE, Mechanical:ME") {
  const { user, verification } = await registerAccount({ name: `${orgName} TPO`, email, password: PASSWORD, accountType: "COLLEGE", orgName, acceptTerms: true });
  await verifyEmail(verification!.token);
  await updateCollegeProfile(await actor(user.id), {
    name: orgName, city: "Chennai", country: "India", officialEmail: email, placementOfficer: "Dr. TPO", placementEmail: email, departments,
  }, { completeOnboarding: true });
  await setOrgStatus(admin, (await actor(user.id)).org!.id, "VERIFIED");
  return actor(user.id);
}

export const jobInput = (over: Record<string, unknown> = {}) => ({
  title: "Frontend Engineer",
  description: "Build delightful, accessible web interfaces with React and TypeScript for our customers.",
  location: "Bengaluru",
  workMode: "HYBRID" as const,
  employmentType: "FULL_TIME" as const,
  experienceMin: 0,
  salaryMin: 600000,
  salaryMax: 1200000,
  currency: "INR",
  skills: "React, TypeScript",
  vacancies: 2,
  graduationYears: "",
  eligibleDepartments: "",
  collegeRestriction: "OPEN_TO_ALL" as const,
  questions: [{ question: "Why do you want to join us?", required: true }],
  ...over,
});

/** Move an interview into the past so feedback/no-show paths can be exercised. */
export async function backdateInterview(id: string) {
  await db.interview.update({ where: { id }, data: { scheduledAt: new Date(Date.now() - 3600_000) } });
}

export const future = (days: number) => new Date(Date.now() + days * 86400_000);

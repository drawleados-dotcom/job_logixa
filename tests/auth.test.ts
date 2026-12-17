import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  createSession, loginWithPassword, registerAccount, requestPasswordReset, resetPassword, userIdFromSession, verifyEmail, destroySession,
} from "@/lib/auth/service";
import { setJobStatus, createJob } from "@/lib/services/jobs";
import { actor, jobInput, makeAdmin, PASSWORD, resetDb, studentRegistration } from "./helpers";
import { setOrgStatus } from "@/lib/services/admin";
import { hashPassword } from "@/lib/auth/password";
import { updateCompanyProfile } from "@/lib/services/org";

beforeAll(resetDb);

describe("1. Student registration and login", () => {
  it("registers, requires email verification, then logs in with a session", async () => {
    const { user, verification } = await registerAccount(studentRegistration("Asha Rao", "Asha@Example.com", { phone: "97412 35680" }));
    expect(user.email).toBe("asha@example.com");
    expect(user.role).toBe("STUDENT");
    expect(user.phone).toBe("+919741235680"); // normalised Indian mobile
    const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: user.id } });
    expect(profile).toMatchObject({ degree: "B.E.", branch: "Computer Science & Engineering", graduationYear: 2026, state: "Tamil Nadu", pincode: "600001", collegeName: "Independent Institute" });
    // An email was "sent" (logged to outbox since SMTP is not configured)
    expect(await db.emailOutbox.count({ where: { to: "asha@example.com", status: "LOGGED" } })).toBe(1);

    await expect(loginWithPassword("asha@example.com", PASSWORD)).rejects.toThrow(/verify your email/);
    await verifyEmail(verification!.token);
    await expect(verifyEmail(verification!.token)).rejects.toThrow(/invalid or has expired/); // single-use

    await expect(loginWithPassword("asha@example.com", "wrong-pass1")).rejects.toThrow(/Invalid email or password/);
    const { token } = await loginWithPassword("asha@example.com", PASSWORD);
    expect(await userIdFromSession(token)).toBe(user.id);
    await destroySession(token);
    expect(await userIdFromSession(token)).toBeNull();
  });

  it("rejects duplicate emails and weak passwords", async () => {
    await expect(registerAccount(studentRegistration("Dup", "asha@example.com"))).rejects.toThrow(/already exists/);
    await expect(registerAccount(studentRegistration("Weak", "weak@example.com", { password: "short" }))).rejects.toThrow();
    await expect(registerAccount(studentRegistration("Plain", "plain@example.com", { password: "Passw0rd" }))).rejects.toThrow(/special character/);
    // 5.1: mobile, course details and address are mandatory for students
    await expect(registerAccount(studentRegistration("No Phone", "nophone@example.com", { phone: undefined }))).rejects.toThrow(/Mobile number is required/);
    await expect(registerAccount(studentRegistration("No Degree", "nodegree@example.com", { degree: undefined }))).rejects.toThrow(/degree/i);
    await expect(registerAccount(studentRegistration("No PIN", "nopin@example.com", { pincode: undefined }))).rejects.toThrow(/PIN/);
  });

  it("resets a forgotten password and revokes existing sessions", async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: "asha@example.com" } });
    const old = await createSession(u.id);
    const r = await requestPasswordReset("asha@example.com");
    expect(await requestPasswordReset("nobody@example.com")).toBeNull(); // no account enumeration
    await resetPassword(r!.token, "N3wPassword!");
    expect(await userIdFromSession(old)).toBeNull();
    await expect(loginWithPassword("asha@example.com", PASSWORD)).rejects.toThrow();
    await expect(loginWithPassword("asha@example.com", "N3wPassword!")).resolves.toBeTruthy();
  });
});

describe("2. Company registration and login", () => {
  it("creates a PENDING organization with an OWNER and cannot publish until verified", async () => {
    const admin = await makeAdmin();
    const { user, verification } = await registerAccount({ name: "Ravi HR", email: "hr@acme.test", password: PASSWORD, accountType: "COMPANY", orgName: "Acme Corp", acceptTerms: true });
    await verifyEmail(verification!.token);
    const { token } = await loginWithPassword("hr@acme.test", PASSWORD);
    expect(await userIdFromSession(token)).toBe(user.id);

    let a = await actor(user.id);
    expect(a.org?.type).toBe("COMPANY");
    expect(a.org?.status).toBe("PENDING");
    expect(a.memberRole).toBe("OWNER");
    expect(await db.subscription.count({ where: { orgId: a.org!.id } })).toBe(1);

    const profile = { name: "Acme Corp", industry: "Software", companySize: "11-50", description: "Acme builds rockets and roadrunner traps.", city: "Pune", country: "India", officialEmail: "hr@acme.test", hrContactName: "Ravi", hrContactDesignation: "HR Manager", hrContactEmail: "hr@acme.test", hrContactPhone: "+91 20 4000 1234", registrationId: "U12345MH2020PTC000001" };
    // 6.1: the authorized representative declaration is required to complete onboarding
    await expect(updateCompanyProfile(a, profile, { completeOnboarding: true })).rejects.toThrow(/declaration/);
    await updateCompanyProfile(a, { ...profile, declarationName: "Ravi Kumar", acceptDeclaration: true }, { completeOnboarding: true });
    const org = await db.organization.findUniqueOrThrow({ where: { id: a.org!.id } });
    expect(org.declarationName).toBe("Ravi Kumar");
    expect(org.declarationAcceptedAt).not.toBeNull();
    expect(org.hrContactDesignation).toBe("HR Manager");
    a = await actor(user.id);
    expect(a.onboarded).toBe(true);

    const job = await createJob(a, jobInput());
    await expect(setJobStatus(a, job.id, "PUBLISHED")).rejects.toThrow(/must be verified/);
    await setOrgStatus(admin, a.org!.id, "VERIFIED");
    await setJobStatus(await actor(user.id), job.id, "PUBLISHED");
    expect((await db.job.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("PUBLISHED");
    expect(await db.auditLog.count({ where: { action: "org.verified", entityId: a.org!.id } })).toBe(1);
  });
});

describe("3. College registration and login", () => {
  it("creates a college org and departments during onboarding", async () => {
    const { user, verification } = await registerAccount({ name: "Dr Meena", email: "tpo@iit.test", password: PASSWORD, accountType: "COLLEGE", orgName: "Institute of Tech", acceptTerms: true });
    await verifyEmail(verification!.token);
    const { token } = await loginWithPassword("tpo@iit.test", PASSWORD);
    expect(await userIdFromSession(token)).toBe(user.id);
    const { updateCollegeProfile } = await import("@/lib/services/org");
    await updateCollegeProfile(await actor(user.id), { name: "Institute of Tech", city: "Chennai", country: "India", officialEmail: "tpo@iit.test", placementOfficer: "Dr Meena", placementEmail: "tpo@iit.test", departments: "Computer Science:CSE, Electronics:ECE" }, { completeOnboarding: true });
    const a = await actor(user.id);
    expect(a.org?.type).toBe("COLLEGE");
    expect(await db.department.count({ where: { orgId: a.org!.id } })).toBe(2);
  });
});

describe("Separate sign-in for administrators", () => {
  it("administrators sign in only at /admin, everyone else only at /login", async () => {
    const passwordHash = await hashPassword(PASSWORD);
    await db.user.create({ data: { email: "ops-portal@test.local", name: "Ops", role: "PLATFORM_ADMIN", passwordHash, emailVerifiedAt: new Date(), onboardedAt: new Date() } });
    await db.user.create({ data: { email: "root-portal@test.local", name: "Root", role: "SUPER_ADMIN", passwordHash, emailVerifiedAt: new Date(), onboardedAt: new Date() } });
    await db.user.create({ data: { email: "stu-portal@test.local", name: "Stu", role: "STUDENT", passwordHash, emailVerifiedAt: new Date() } });

    for (const email of ["ops-portal@test.local", "root-portal@test.local"]) {
      await expect(loginWithPassword(email, PASSWORD, {}, "app")).rejects.toThrow(/sign in at \/admin/);
      expect((await loginWithPassword(email, PASSWORD, {}, "admin")).token).toBeTruthy();
    }
    // Without the right password, neither page says which kind of account it is
    await expect(loginWithPassword("ops-portal@test.local", "wrong-pass1", {}, "app")).rejects.toThrow(/Invalid email or password/);
    await expect(loginWithPassword("stu-portal@test.local", "wrong-pass1", {}, "admin")).rejects.toThrow(/Invalid email or password/);

    await expect(loginWithPassword("stu-portal@test.local", PASSWORD, {}, "admin")).rejects.toThrow(/only for Logixa administrators/);
    expect((await loginWithPassword("stu-portal@test.local", PASSWORD, {}, "app")).token).toBeTruthy();
    // No session was started for the refused attempts
    const ops = await db.user.findUniqueOrThrow({ where: { email: "ops-portal@test.local" } });
    expect(await db.session.count({ where: { userId: ops.id } })).toBe(1);
  });

  it("the Student, Corporate and College sign-ins each take their own kind of account only", async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const data = { passwordHash, emailVerifiedAt: new Date(), onboardedAt: new Date() };
    const stu = await db.user.create({ data: { ...data, email: "stu-kind@test.local", name: "Stu", role: "STUDENT" } });
    await db.user.create({ data: { ...data, email: "co-kind@test.local", name: "Co", role: "COMPANY" } });
    await db.user.create({ data: { ...data, email: "col-kind@test.local", name: "Col", role: "COLLEGE" } });
    await db.user.create({ data: { ...data, email: "ops-kind@test.local", name: "Ops", role: "PLATFORM_ADMIN" } });

    expect((await loginWithPassword("stu-kind@test.local", PASSWORD, {}, "STUDENT")).token).toBeTruthy();
    expect((await loginWithPassword("co-kind@test.local", PASSWORD, {}, "COMPANY")).token).toBeTruthy();
    expect((await loginWithPassword("col-kind@test.local", PASSWORD, {}, "COLLEGE")).token).toBeTruthy();

    await expect(loginWithPassword("stu-kind@test.local", PASSWORD, {}, "COMPANY")).rejects.toThrow("Corporate sign in is for corporate accounts only. This is a student account: use Student sign in instead.");
    await expect(loginWithPassword("stu-kind@test.local", PASSWORD, {}, "COLLEGE")).rejects.toThrow(/College sign in is for college accounts only/);
    await expect(loginWithPassword("co-kind@test.local", PASSWORD, {}, "STUDENT")).rejects.toThrow(/This is a corporate account: use Corporate sign in/);
    await expect(loginWithPassword("col-kind@test.local", PASSWORD, {}, "COMPANY")).rejects.toThrow(/This is a college account: use College sign in/);
    await expect(loginWithPassword("ops-kind@test.local", PASSWORD, {}, "STUDENT")).rejects.toThrow(/sign in at \/admin/);
    // A wrong password says nothing about the kind of account
    await expect(loginWithPassword("co-kind@test.local", "wrong-pass1", {}, "STUDENT")).rejects.toThrow(/Invalid email or password/);
    // Only the accepted sign-in started a session
    expect(await db.session.count({ where: { userId: stu.id } })).toBe(1);
  });
});

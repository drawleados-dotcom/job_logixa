import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  createSession, loginWithPassword, registerAccount, requestPasswordReset, resetPassword, userIdFromSession, verifyEmail, destroySession,
} from "@/lib/auth/service";
import { setJobStatus, createJob } from "@/lib/services/jobs";
import { actor, jobInput, makeAdmin, PASSWORD, resetDb } from "./helpers";
import { setOrgStatus } from "@/lib/services/admin";
import { updateCompanyProfile } from "@/lib/services/org";

beforeAll(resetDb);

describe("1. Student registration and login", () => {
  it("registers, requires email verification, then logs in with a session", async () => {
    const { user, verification } = await registerAccount({ name: "Asha Rao", email: "Asha@Example.com", password: PASSWORD, accountType: "STUDENT", acceptTerms: true });
    expect(user.email).toBe("asha@example.com");
    expect(user.role).toBe("STUDENT");
    expect(await db.studentProfile.count({ where: { userId: user.id } })).toBe(1);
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
    await expect(registerAccount({ name: "Dup", email: "asha@example.com", password: PASSWORD, accountType: "STUDENT", acceptTerms: true })).rejects.toThrow(/already exists/);
    await expect(registerAccount({ name: "Weak", email: "weak@example.com", password: "short", accountType: "STUDENT", acceptTerms: true })).rejects.toThrow();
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

    await updateCompanyProfile(a, { name: "Acme Corp", industry: "Software", companySize: "11-50", description: "Acme builds rockets and roadrunner traps.", city: "Pune", country: "India", officialEmail: "hr@acme.test", hrContactName: "Ravi", hrContactEmail: "hr@acme.test" }, { completeOnboarding: true });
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

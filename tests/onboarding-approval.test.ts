import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { registerAccount, verifyEmail } from "@/lib/auth/service";
import { officePhoneError } from "@/lib/phone-format";
import { approvalOverview, commandCenter, orgOverview } from "@/lib/services/admin-overview";
import { setJobApproval, setOrgStatus, updateSetting } from "@/lib/services/admin";
import { createJob } from "@/lib/services/jobs";
import { contactToAdd, saveContact, updateCollegeProfile, updateCompanyProfile } from "@/lib/services/org";
import { importOrganizations } from "@/lib/services/org-import";
import { jobApprovalRequired, onboardingIds } from "@/lib/services/org-approval";
import { actor, jobInput, makeAdmin, makeCompany, PASSWORD, resetDb } from "./helpers";

let admin: Actor;
const signUp = async (accountType: "COMPANY" | "COLLEGE", orgName: string, email: string) => {
  const { user, verification } = await registerAccount({ name: `${orgName} Owner`, email, password: PASSWORD, accountType, orgName, acceptTerms: true });
  await verifyEmail(verification!.token);
  return actor(user.id);
};
const company = (over: Record<string, unknown> = {}) => ({ name: "Zeta Labs", industry: "Software", companySize: "11-50", description: "We build software for hospitals.", city: "Pune", country: "India", officialEmail: "hr@zeta.test", phone: "020 2567 8123", declarationName: "Asha Rao", acceptDeclaration: true, ...over });
const college = (over: Record<string, unknown> = {}) => ({ name: "Lake College", city: "Chennai", country: "India", officialEmail: "tpo@lake.test", phone: "98412 36750", ...over });

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
});

describe("approval starts once onboarding is complete", () => {
  it("keeps a company out of the admins' queue until its owner finishes onboarding", async () => {
    const owner = await signUp("COMPANY", "Zeta Labs", "hr@zeta.test"), id = owner.org!.id;
    expect(await approvalOverview(admin)).toMatchObject({ companies: 0, pending: 0 });
    expect(await commandCenter(admin)).toMatchObject({ employers: 1, pendingEmployers: 0 });
    expect(await orgOverview(admin, "COMPANY")).toMatchObject({ total: 1, pending: 0, rows: [] });
    expect(await onboardingIds([id])).toEqual(new Set([id]));
    await expect(setOrgStatus(admin, id, "VERIFIED")).rejects.toThrow(/hasn't finished onboarding/);

    await updateCompanyProfile(owner, company(), { completeOnboarding: true });
    expect(await approvalOverview(admin)).toMatchObject({ companies: 1, pending: 1, high: 0 });
    expect(await commandCenter(admin)).toMatchObject({ pendingEmployers: 1 });
    expect((await orgOverview(admin, "COMPANY")).rows).toMatchObject([{ id, status: "PENDING" }]);
    expect(await onboardingIds([id])).toEqual(new Set());
    expect(await db.notification.count({ where: { userId: admin.id, type: "org.awaiting_approval" } })).toBe(1);
    await setOrgStatus(admin, id, "VERIFIED");
  });

  it("does the same for a college, also when the account has no onboarding field at all", async () => {
    const owner = await signUp("COLLEGE", "Lake College", "tpo@lake.test"), id = owner.org!.id;
    await db.$runCommandRaw({ update: "User", updates: [{ q: { _id: owner.id }, u: { $unset: { onboardedAt: "" } } }] });
    expect(await approvalOverview(admin)).toMatchObject({ colleges: 0 });
    // The college overview lists every college, also one still onboarding.
    expect(await orgOverview(admin, "COLLEGE")).toMatchObject({ total: 1, pending: 0, rows: [{ id }], onboarding: new Set([id]) });
    await updateCollegeProfile(owner, college(), { completeOnboarding: true });
    expect(await approvalOverview(admin)).toMatchObject({ colleges: 1 });
    const sent = await orgOverview(admin, "COLLEGE");
    expect(sent.rows.map((r) => r.id)).toEqual([id]);
    expect(sent.onboarding.size).toBe(0);
    await setOrgStatus(admin, id, "VERIFIED");
  });

  it("counts the wait from when onboarding was completed, not from sign-up", async () => {
    const owner = await signUp("COMPANY", "Slow Co", "hr@slow.test");
    await db.organization.update({ where: { id: owner.org!.id }, data: { createdAt: new Date(Date.now() - 10 * 86_400_000) } });
    await updateCompanyProfile(owner, company({ name: "Slow Co", officialEmail: "hr@slow.test" }), { completeOnboarding: true });
    expect(await approvalOverview(admin)).toMatchObject({ companies: 1, high: 0 });
    await db.user.update({ where: { id: owner.id }, data: { onboardedAt: new Date(Date.now() - 3 * 86_400_000) } });
    expect(await approvalOverview(admin)).toMatchObject({ high: 1 });
    await setOrgStatus(admin, owner.org!.id, "REJECTED", "Test");
  });

  it("lets an admin approve an imported organization whose owner hasn't joined yet", async () => {
    await importOrganizations(admin, "COMPANY", [{ "Company Name": "Imported Co", Email: "hr@imported.test" }], { status: "PENDING", sendInvites: false });
    expect(await approvalOverview(admin)).toMatchObject({ companies: 1 });
    await setOrgStatus(admin, (await db.organization.findFirstOrThrow({ where: { name: "Imported Co" } })).id, "VERIFIED");
  });
});

describe("the phone number in onboarding", () => {
  it("is required and has to be a real one", async () => {
    const co = await signUp("COMPANY", "Phone Co", "hr@phone.test"), col = await signUp("COLLEGE", "Phone College", "tpo@phone.test");
    for (const phone of ["", "12345", "9999999999", "call me", "1234567890"]) {
      await expect(updateCompanyProfile(co, company({ phone }), { completeOnboarding: true }), phone).rejects.toThrow(/phone number/i);
      await expect(updateCollegeProfile(col, college({ phone }), { completeOnboarding: true }), phone).rejects.toThrow(/phone number/i);
    }
    expect((await actor(co.id)).onboarded).toBe(false);
  });

  it("accepts mobiles, landlines, toll-free and foreign numbers", () => {
    for (const ok of ["98412 36750", "+91 98412 36750", "09841236750", "044 2257 8001", "+91 44 2257 8001", "+91 044 2257 8001", "080-4123-7788", "1800 425 1199", "+1 415 555 2671", "+44 20 7946 0958"]) expect(officePhoneError(ok), ok).toBeNull();
    for (const bad of ["2257 8001", "+91 12345", "+1", "98412 3675", "984123675011", "044 0000 0000", "98412x36750", "+91 98989 89898"]) expect(officePhoneError(bad), bad).toMatch(/valid phone number/);
  });
});

describe("the HR contact, asked for after approval", () => {
  it("is asked of the company's owner until it is saved", async () => {
    const owner = await actor((await db.user.findUniqueOrThrow({ where: { email: "hr@zeta.test" } })).id);
    expect(await contactToAdd(owner)).toMatchObject({ type: "COMPANY", values: { hrContactName: "", hrContactPhone: "" } });
    expect(await contactToAdd({ ...owner, memberRole: "RECRUITER" })).toBeNull();
    const hr = { hrContactName: "Asha Rao", hrContactDesignation: "HR Lead", hrContactEmail: "asha@zeta.test", hrContactPhone: "98412 36750" };
    await expect(saveContact(owner, { ...hr, hrContactPhone: "123" })).rejects.toThrow(/valid phone number/);
    await expect(saveContact({ ...owner, memberRole: "RECRUITER" }, hr)).rejects.toThrow();
    await saveContact(owner, hr);
    expect(await db.organization.findUniqueOrThrow({ where: { id: owner.org!.id } })).toMatchObject({ ...hr, name: "Zeta Labs", industry: "Software" });
    expect(await contactToAdd(owner)).toBeNull();
  });

  it("asks a college for its placement officer", async () => {
    const owner = await actor((await db.user.findUniqueOrThrow({ where: { email: "tpo@lake.test" } })).id);
    expect(await contactToAdd(owner)).toMatchObject({ type: "COLLEGE" });
    await saveContact(owner, { placementOfficer: "Dr Meena", placementEmail: "meena@lake.test", placementPhone: "044 2257 8001" });
    expect(await contactToAdd(owner)).toBeNull();
  });
});

describe("job approval per employer", () => {
  it("goes by the employer's own setting, and by the platform's where it has none", async () => {
    const strict = await makeCompany(admin, "Strict Co", "hr@strict.test"), trusted = await makeCompany(admin, "Trusted Co", "hr@trusted.test");
    const post = async (a: Actor, title: string) => (await db.job.findUniqueOrThrow({ where: { id: (await createJob(a, jobInput({ title }), { publish: true })).id } })).status;
    expect(await post(strict, "First")).toBe("PUBLISHED");

    await setJobApproval(admin, strict.org!.id, true);
    expect(await post(strict, "Second")).toBe("PENDING_APPROVAL");
    expect(await post(trusted, "First")).toBe("PUBLISHED");

    await setJobApproval(admin, trusted.org!.id, false);
    await updateSetting(admin, "requireJobApproval", true);
    expect(await post(trusted, "Second")).toBe("PUBLISHED");
    // An employer from before the setting existed doesn't have the field.
    await db.$runCommandRaw({ update: "Organization", updates: [{ q: { _id: strict.org!.id }, u: { $unset: { jobApproval: "" } } }] });
    expect(await jobApprovalRequired(strict.org!.id)).toBe(true);
    await updateSetting(admin, "requireJobApproval", false);
    expect(await jobApprovalRequired(strict.org!.id)).toBe(false);
  });

  it("is a Super Admin's to change, for employers only", async () => {
    const co = await db.organization.findFirstOrThrow({ where: { name: "Strict Co" } }), lake = await db.organization.findFirstOrThrow({ where: { name: "Lake College" } });
    await expect(setJobApproval({ ...admin, role: "PLATFORM_ADMIN" }, co.id, false)).rejects.toThrow(/Super Admin/);
    await expect(setJobApproval(admin, lake.id, true)).rejects.toThrow(/not found/i);
    expect(await db.auditLog.count({ where: { action: "org.job_approval_changed", entityId: co.id } })).toBe(1);
  });
});

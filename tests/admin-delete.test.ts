import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { resetRateLimits } from "@/lib/rate-limit";
import { deleteOrganizations, deleteOrgMembers, deleteStudentAccount, deleteUsers } from "@/lib/services/admin";
import { createPlatformAnnouncement, deleteAnnouncement } from "@/lib/services/announcements";
import { deleteContent } from "@/lib/services/platform";
import { deletePlan } from "@/lib/services/plans";
import { deleteTemplate } from "@/lib/services/resume-templates";
import { PASSWORD, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor;
type Case = { name: string; run: (password: string) => Promise<unknown>; left: () => Promise<number> };
let cases: Case[];

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  const [company, college] = [await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test"), await makeCollege(admin, "Test College", "tpo@college.test")];
  const [one, two] = [await makeStudent("Priya Sharma", "priya@student.test"), await makeStudent("Karan Mehta", "karan@student.test")];
  const member = await db.user.create({ data: { email: "staff@nimbus.test", name: "Staff", role: "COMPANY", emailVerifiedAt: new Date() } });
  const m = await db.orgMember.create({ data: { orgId: company.org!.id, userId: member.id, role: "RECRUITER" } });
  const news = await createPlatformAnnouncement(admin, { title: "Hello everyone", body: "Some news for everyone here", audience: "ALL" } as never);
  const faq = await db.contentItem.create({ data: { kind: "FAQ", title: "A question", body: "An answer" } });
  const user = (id: string) => () => db.user.count({ where: { id } });
  cases = [
    { name: "a student", run: (p) => deleteStudentAccount(admin, one.id, p), left: user(one.id) },
    { name: "user accounts", run: (p) => deleteUsers(admin, [two.id], p), left: user(two.id) },
    { name: "staff accounts", run: (p) => deleteOrgMembers(admin, [m.id], p), left: user(member.id) },
    { name: "an employer", run: (p) => deleteOrganizations(admin, [company.org!.id], p), left: () => db.organization.count({ where: { id: company.org!.id } }) },
    { name: "a college", run: (p) => deleteOrganizations(admin, [college.org!.id], p), left: () => db.organization.count({ where: { id: college.org!.id } }) },
    { name: "an announcement", run: (p) => deleteAnnouncement(admin, news.id, p), left: () => db.announcement.count({ where: { id: news.id } }) },
    { name: "website content", run: (p) => deleteContent(admin, faq.id, p), left: () => db.contentItem.count({ where: { id: faq.id } }) },
    { name: "a plan", run: (p) => deletePlan(admin, "student-plus", p), left: async () => ((await db.plan.count({ where: { id: "student-plus" } })) || !(await db.auditLog.count({ where: { action: "plan.deleted" } })) ? 1 : 0) },
    { name: "a resume template", run: (p) => deleteTemplate(admin, "profile", p), left: async () => ((await db.auditLog.count({ where: { action: "resume_template.deleted" } })) ? 0 : 1) },
  ];
});

describe("Every delete in the admin portal", () => {
  afterEach(() => { process.env.DISABLE_RATE_LIMIT = "1"; resetRateLimits(); });

  it("refuses anything but the admin's own password, and deletes nothing", async () => {
    for (const c of cases) {
      for (const wrong of ["", "DELETE", "priya@student.test", "wrong", `${PASSWORD} `, undefined as never]) await expect(c.run(wrong), c.name).rejects.toThrow(/password/i);
      expect(await c.left(), c.name).toBe(1);
    }
  });

  it("asks for a password to be set when the account has none", async () => {
    const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: admin.id } });
    await db.user.update({ where: { id: admin.id }, data: { passwordHash: null } });
    await expect(cases[0]!.run(PASSWORD)).rejects.toThrow(/no password yet/);
    await db.user.update({ where: { id: admin.id }, data: { passwordHash } });
    expect(await cases[0]!.left()).toBe(1);
  });

  it("stops after five wrong tries, also for the right password", async () => {
    delete process.env.DISABLE_RATE_LIMIT;
    resetRateLimits();
    for (let i = 0; i < 5; i++) await expect(cases[0]!.run("wrong")).rejects.toThrow(/incorrect/);
    await expect(cases[0]!.run(PASSWORD)).rejects.toThrow(/Too many attempts/);
    expect(await cases[0]!.left()).toBe(1);
  });

  it("goes ahead with it", async () => {
    delete process.env.DISABLE_RATE_LIMIT; // nine in a row: correct passwords don't count as tries
    resetRateLimits();
    for (const c of cases) {
      await c.run(PASSWORD);
      expect(await c.left(), c.name).toBe(0);
    }
  });

  it("has no Delete button of another kind on an admin page", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith(".tsx") ? [join(dir, f.name)] : []));
    expect(files("src/app/admin").filter((f) => /<ActionButton[^\n]*delete\w*Action/i.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { makeAdmin, makeCollege, makeCompany, resetDb } from "./helpers";

let admin: Actor;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
});

describe("Companies and colleges wait for admin approval", () => {
  it("tells the admins when a company or college finishes onboarding", async () => {
    const company = await makeCompany(admin, "Waiting Works", "hr@waiting.test", false);
    expect(company.org!.status).toBe("PENDING");
    await makeCollege(admin, "Patience College", "tpo@patience.test"); // onboards while pending, then is approved

    const notes = await db.notification.findMany({ where: { userId: admin.id, type: "org.awaiting_approval" }, orderBy: { createdAt: "asc" } });
    expect(notes.map((n) => [n.title, n.link])).toEqual([
      ["New company waiting for approval: Waiting Works", "/admin/companies?status=PENDING"],
      ["New college waiting for approval: Patience College", "/admin/colleges?status=PENDING"],
    ]);
  });
});

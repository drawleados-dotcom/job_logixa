import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { demoLogin } from "@/lib/demo";
import { userIdFromSession } from "@/lib/auth/service";
import { makeStudent, resetDb } from "./helpers";

beforeAll(async () => {
  await resetDb();
  await makeStudent("Priya Sharma", "priya@student.dev");
  await makeStudent("Real Person", "real@example.com");
});
afterEach(() => { process.env.DEMO_LOGIN_ENABLED = "false"; });

describe("One-click demo login", () => {
  it("is refused unless DEMO_LOGIN_ENABLED=true", async () => {
    process.env.DEMO_LOGIN_ENABLED = "false";
    await expect(demoLogin("priya@student.dev")).rejects.toThrow(/disabled/);
  });
  it("only works for the seeded demo accounts", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    await expect(demoLogin("real@example.com")).rejects.toThrow(/Not a demo account/);
    const { user, token } = await demoLogin("priya@student.dev");
    expect(await userIdFromSession(token)).toBe(user.id);
  });
  it("tells you to seed when the demo data is missing", async () => {
    process.env.DEMO_LOGIN_ENABLED = "true";
    await expect(demoLogin("hr@nimbus.dev")).rejects.toThrow(/db:seed/);
  });
});

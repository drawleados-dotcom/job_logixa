import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { accountType, accountTypeOfPath, signInPath, signUpPath } from "@/lib/auth/portal-paths";

describe("Sign-in and sign-up pages are for one kind of account", () => {
  it("keeps the role in the address, whichever way it is written", () => {
    expect([signInPath("STUDENT"), signInPath("company"), signInPath("COLLEGE")]).toEqual(["/login?as=student", "/login?as=company", "/login?as=college"]);
    expect([signUpPath("student"), signUpPath("COMPANY"), signUpPath("college")]).toEqual(["/register?type=STUDENT", "/register?type=COMPANY", "/register?type=COLLEGE"]);
  });

  it("falls back to the student pages, and sends administrators to their own sign-in", () => {
    for (const who of [undefined, null, "", "nope"]) {
      expect(signInPath(who)).toBe("/login?as=student");
      expect(signUpPath(who)).toBe("/register?type=STUDENT");
    }
    expect([signInPath("SUPER_ADMIN"), signInPath("PLATFORM_ADMIN", { reset: "1" }), signInPath("admin")]).toEqual(["/admin", "/admin?reset=1", "/admin"]);
  });

  it("adds other parameters, encoded, and leaves out the missing ones", () => {
    expect(signInPath("COMPANY", { mfa: "1", next: "/company/jobs?x=1&y=2" })).toBe("/login?as=company&mfa=1&next=%2Fcompany%2Fjobs%3Fx%3D1%26y%3D2");
    expect(signInPath("COLLEGE", { next: undefined })).toBe("/login?as=college");
    expect(signUpPath("COLLEGE", { with: "google" })).toBe("/register?type=COLLEGE&with=google");
  });

  it("tells the role from the page a visitor was on their way to", () => {
    expect(["/student/jobs/1", "/company", "/college?tab=1"].map(accountTypeOfPath)).toEqual(["STUDENT", "COMPANY", "COLLEGE"]);
    expect(["/companyx", "/admin", "/onboarding", "//company", undefined].map(accountTypeOfPath)).toEqual(Array(5).fill(undefined));
    expect(accountType(["STUDENT"])).toBeUndefined();
  });

  it("every sign-up link in the app names its role", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    const bare = files.filter((f) => /["'`]\/register["'`]/.test(readFileSync(join("src", f), "utf8")) && !f.endsWith("portal-paths.ts"));
    expect(bare).toEqual([]);
  });
});

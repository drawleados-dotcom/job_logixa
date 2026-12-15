import { describe, expect, it } from "vitest";
import { landingPath } from "@/lib/redirects";

describe("where a user lands after signing in", () => {
  const seen = new Date();
  it("opens the profile popup for a new student, whatever page they asked for", () => {
    expect(landingPath({ role: "STUDENT", onboardedAt: null })).toBe("/student/profile?setup=1");
    expect(landingPath({ role: "STUDENT", onboardedAt: null }, "/student/inbox")).toBe("/student/profile?setup=1");
  });
  it("doesn't open it again for a student who has been there", () => {
    expect(landingPath({ role: "STUDENT", onboardedAt: seen })).not.toContain("setup");
    expect(landingPath({ role: "STUDENT", onboardedAt: seen }, "/student/inbox")).toBe("/student/inbox");
  });
  it("sends new employers and colleges to onboarding", () => {
    expect(landingPath({ role: "COMPANY", onboardedAt: null })).toBe("/onboarding");
    expect(landingPath({ role: "COLLEGE", onboardedAt: null })).toBe("/onboarding");
  });
});

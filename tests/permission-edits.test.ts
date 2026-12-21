import { describe, expect, it } from "vitest";
import { cleanGrants, isDefaultGrants, MATRIX, withEdits } from "@/lib/permissions";

describe("Roles & permissions edits", () => {
  it("keeps known roles, actions and scopes only", () => {
    expect(cleanGrants({ STUDENT: { view: "own", edit: "bogus", fly: true }, NOBODY: { view: true }, FACULTY: {} })).toEqual({ STUDENT: { view: "own" } });
    expect(cleanGrants("nope")).toEqual({});
  });

  it("lays edits over the defaults and marks the edited areas", () => {
    const m = withEdits({ profile: { STUDENT: { view: "own" } } });
    const profile = m.find((c) => c.key === "profile")!;
    expect(profile.edited).toBe(true);
    expect(profile.grants).toEqual({ STUDENT: { view: "own" } });
    expect(m.filter((c) => c.edited)).toHaveLength(1);
  });

  it("treats the built-in grants as no edit", () => {
    const job = MATRIX.find((c) => c.key === "job")!;
    expect(isDefaultGrants("job", job.grants)).toBe(true);
    expect(withEdits({ job: job.grants }).find((c) => c.key === "job")!.edited).toBe(false);
  });
});

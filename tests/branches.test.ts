import { describe, expect, it } from "vitest";
import { branchesByDegree } from "@/lib/branches";
import { SETTING_DEFAULTS, degreeBranches } from "@/lib/services/settings";

const { masterDegrees, masterBranches } = SETTING_DEFAULTS;

describe("branches by degree", () => {
  const by = degreeBranches({ masterDegrees, masterBranches });

  it("offers each degree its own branches", () => {
    expect(by["B.E."]).toContain("Mechanical Engineering");
    expect(by["B.E."]).not.toContain("Physics");
    expect(by["B.E."]).not.toContain("Commerce");
    expect(by["B.Sc"]).toContain("Physics");
    expect(by["B.Sc"]).not.toContain("Mechanical Engineering");
    expect(by["B.Com"]).toContain("Commerce");
    expect(by["MBA"]).toContain("Marketing");
  });

  it("has a list for every default degree, without repeats, ending in Other", () => {
    for (const d of masterDegrees) {
      expect(by[d].length, d).toBeGreaterThan(1);
      expect(new Set(by[d]).size, d).toBe(by[d].length);
      expect(by[d].at(-1), d).toBe("Other");
    }
  });

  it("keeps every default branch available under some degree", () => {
    const narrow = new Set(masterDegrees.filter((d) => d !== "Ph.D").flatMap((d) => by[d]));
    for (const b of masterBranches) expect(narrow.has(b), b).toBe(true);
  });

  it("gives Ph.D and degrees it doesn't know every branch, and ignores how a degree is written", () => {
    const own = branchesByDegree(["BSC", "B.Voc"], masterBranches, masterBranches);
    expect(own["BSC"]).toEqual(by["B.Sc"]);
    for (const list of [own["B.Voc"], by["Ph.D"]]) expect(list).toEqual(expect.arrayContaining(["Physics", "Mechanical Engineering", "Commerce"]));
  });

  it("follows the Super Admin's branch list", () => {
    const own = branchesByDegree(["B.E.", "B.Sc"], [...masterBranches.filter((b) => b !== "Civil Engineering"), "Nanotechnology"], masterBranches);
    expect(own["B.E."]).not.toContain("Civil Engineering");
    expect(own["B.E."]).toContain("Nanotechnology");
    expect(own["B.Sc"]).toContain("Nanotechnology");
  });
});

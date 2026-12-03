import { describe, expect, it } from "vitest";
import { analyzeResume, rewriteBullet } from "@/lib/ats/analyze";
import type { ExtractedResume } from "@/lib/ats/types";

const extracted: ExtractedResume = {
  kind: "docx", text: "Ada Example\nada@gmail.com | +1 555 123 4567\n\nEXPERIENCE\n\nHelped the team to write accessible components for a student portal.",
  pages: 1, sizeBytes: 1000,
  layout: { scannedPages: 0, images: 0, multiColumn: false, tables: 0, textBoxes: 0, headerFooterText: "", links: [] },
};

describe("ATS analyzer regressions", () => {
  it("does not mistake an email provider domain for a website", () => {
    const report = analyzeResume(extracted, { id: "r1", name: "Resume" });
    expect(report.contact.email).toBe("ada@gmail.com");
    expect(report.contact.website).toBeUndefined();
  });

  it("rewrites helped plus an infinitive into grammatical wording", () => {
    const rewrite = rewriteBullet("helped the team to write accessible components");
    expect(rewrite?.suggestion).toMatch(/^Worked with the team to write/);
    expect(rewrite?.suggestion).not.toContain("Collaborated to");
  });

  it("flags repeated keyboard-mash project descriptions and caps the score", () => {
    const mash = "qwertyxfggufydhuhgufuyfyt7fytyuhyfgvghjhguhjkjhjk";
    const report = analyzeResume({
      ...extracted,
      text: `Harish Example\nharish@example.com | +91 98765 43210\n\nSUMMARY\nWebsite developer with experience building websites and applications.\n\nEXPERIENCE\nWebsite Developer\nBuilt and maintained websites for clients.\n\nPROJECTS\nConstruction OS\n${mash} ${mash} ${mash}\nHealth Care OS\n${mash} ${mash} ${mash}\nJob Portal OS\n${mash} ${mash} ${mash}\n\nEDUCATION\nBSc Computer Science, 2024`,
    }, { id: "r1", name: "Resume" });

    expect(report.checks.find((check) => check.id === "description-quality")?.status).toBe("fail");
    expect(report.score).toBeLessThanOrEqual(49);
  });
});

import { describe, expect, it } from "vitest";
import { analyzeResume, rewriteBullet } from "@/lib/ats/analyze";
import type { ExtractedResume } from "@/lib/ats/types";
import { skillsMatch } from "@/lib/ats/score";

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

describe("ATS skills match against a job", () => {
  const resume = { ...extracted, text: "Priya Example\npriya@example.com | +91 98765 43210\n\nSKILLS\nReact, TypeScript, Git\n\nPROJECTS\nBuilt a portal in React and TypeScript.\n\nEDUCATION\nB.Tech Computer Science, 2025" };
  const job = { title: "Frontend Engineer", text: "Build web apps. Docker is a plus.", skills: ["React", "TypeScript", "Node.js", "SQL"], eligibleDegrees: ["B.Tech"] };

  it("scores the job's required skills and lists the matched and missing ones", () => {
    const report = analyzeResume(resume, { id: "r1", name: "Resume" }, job);
    const m = skillsMatch(report)!;
    expect(m.matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(m.missing).toEqual(expect.arrayContaining(["Node.js", "SQL"]));
    expect(m.required.map((k) => k.name)).not.toContain("Git");
    expect(m.percent).toBe(50);
    expect(report.checks.find((c) => c.id === "required")?.detail).toMatch(/Missing 2 of 4 required skills/);
  });

  it("has no skills match without a job", () => {
    expect(skillsMatch(analyzeResume(resume, { id: "r1", name: "Resume" }))).toBeNull();
  });
});

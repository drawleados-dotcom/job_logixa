import { describe, expect, it } from "vitest";
import { analyzeResume, rewriteBullet } from "@/lib/ats/analyze";
import { extractResume } from "@/lib/ats/extract";
import { generateResumePdf } from "@/lib/pdf";
import type { ExtractedResume } from "@/lib/ats/types";

describe("ATS text extraction", () => {
  // A PDF made like the resume builder's. Cleaning up the PDF once read used to throw
  // ("destroy is not a function"), which broke the ATS check page for every PDF resume.
  it("reads a real PDF resume and cleans up without throwing", async () => {
    const pdf = await generateResumePdf({
      fullName: "Ada Example", email: "ada@example.com", phone: "+91 98765 43210", summary: "Frontend developer who builds accessible web apps.",
      skills: ["React", "TypeScript"], education: [{ degree: "B.E.", institution: "Anna Tech University", endYear: 2026 }],
      experience: [{ title: "Frontend Intern", company: "Nimbus Labs", period: "Jun 2025 – Aug 2025", description: "Built a design system used by 4 teams." }],
      projects: [], certifications: [], achievements: [],
    });
    const out = await extractResume(Buffer.from(pdf), "application/pdf");
    expect(out.kind).toBe("pdf");
    expect(out.pages).toBe(1);
    expect(out.text).toContain("Ada Example");
    expect(out.text).toContain("Nimbus Labs");
  });

  it("explains a file that isn't a valid PDF instead of crashing", async () => {
    await expect(extractResume(Buffer.from("%PDF-1.7 not really"), "application/pdf")).rejects.toThrow(/couldn't be read/);
  });
});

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
});

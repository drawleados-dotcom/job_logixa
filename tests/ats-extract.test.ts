import { afterEach, describe, expect, it, vi } from "vitest";
import { generateResumePdf, type ResumeData } from "@/lib/pdf";
import { RESUME_TEMPLATE_IDS, type ResumeTemplateId } from "@/lib/resume-templates";
import { extractResume } from "@/lib/ats/extract";
import { analyzeResume } from "@/lib/ats/analyze";

// Records each document handed out, so a test can check it was released afterwards.
const opened = vi.hoisted(() => ({ docs: [] as { loadingTask: { destroyed: boolean } }[] }));
vi.mock("unpdf", async (load) => {
  const real = await load<typeof import("unpdf")>();
  return {
    ...real,
    getDocumentProxy: async (...args: Parameters<typeof real.getDocumentProxy>) => {
      const doc = await real.getDocumentProxy(...args);
      opened.docs.push(doc as unknown as (typeof opened.docs)[number]);
      return doc;
    },
  };
});
afterEach(() => { opened.docs = []; });

const builderPdf = (template?: ResumeTemplateId, over: Partial<ResumeData> = {}) => generateResumePdf({
  fullName: "Rahul Verma", email: "rahul@student.test", phone: "+91 98765 43210", location: "Chennai", summary: "Final-year CSE student who builds web apps.",
  skills: ["React", "TypeScript", "SQL"],
  education: [{ degree: "B.E.", institution: "Anna Tech University", fieldOfStudy: "Computer Science", startYear: 2022, endYear: 2026, grade: "8.4" }],
  experience: [{ title: "Web Intern", company: "Nimbus Labs", period: "Jun 2025 - Aug 2025", description: "Built a dashboard used by 40 recruiters." }],
  projects: [], certifications: [], achievements: [], ...over,
}, template);

describe("ATS check of a Resume Builder PDF", () => {
  it("reads the text and scores it", async () => {
    const extracted = await extractResume(Buffer.from(await builderPdf()), "application/pdf");
    expect(extracted).toMatchObject({ kind: "pdf", pages: 1 });
    expect(extracted.text).toContain("Rahul Verma");
    expect(extracted.text).toContain("Nimbus Labs");
    const report = analyzeResume(extracted, { id: "r1", name: "Generated resume" });
    expect(report.contact.email).toBe("rahul@student.test");
    expect(report.baseScore).toBeGreaterThan(0);
  });

  it("releases the PDF once it has been read", async () => {
    await extractResume(Buffer.from(await builderPdf()), "application/pdf");
    expect(opened.docs).toHaveLength(1);
    expect(opened.docs[0]!.loadingTask.destroyed).toBe(true);
  });

  it.each(RESUME_TEMPLATE_IDS)("every template can be read by an ATS: %s", async (template) => {
    const extracted = await extractResume(await builderPdf(template), "application/pdf");
    expect(extracted.pages).toBe(1);
    for (const text of ["Rahul Verma", "Nimbus Labs", "Anna Tech University", "TypeScript"]) expect(extracted.text).toContain(text);
    expect(analyzeResume(extracted, { id: "r1", name: "Generated resume" }).contact).toMatchObject({ email: "rahul@student.test" });
  });

  it.each(RESUME_TEMPLATE_IDS)("separates the profile's links and continues long content on more pages: %s", async (template) => {
    const experience = Array.from({ length: 25 }, (_, i) => ({ title: `Role ${i + 1}`, company: "Nimbus Labs", period: "2025", description: "Built a dashboard." }));
    const extracted = await extractResume(await builderPdf(template, { experience, links: "https://www.linkedin.com/in/rahul · https://github.com/rahul" }), "application/pdf");
    expect(extracted.pages).toBeGreaterThan(1);
    expect(extracted.text).toContain("Role 25");
    expect(extracted.text).toContain("linkedin.com/in/rahul");
    expect(extracted.text).not.toContain("·");
  });
});

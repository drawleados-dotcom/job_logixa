import { afterEach, describe, expect, it, vi } from "vitest";
import { generateResumePdf } from "@/lib/pdf";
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

const builderPdf = () => generateResumePdf({
  fullName: "Rahul Verma", email: "rahul@student.test", phone: "+91 98765 43210", location: "Chennai", summary: "Final-year CSE student who builds web apps.",
  skills: ["React", "TypeScript", "SQL"],
  education: [{ degree: "B.E.", institution: "Anna Tech University", fieldOfStudy: "Computer Science", startYear: 2022, endYear: 2026, grade: "8.4" }],
  experience: [{ title: "Web Intern", company: "Nimbus Labs", period: "Jun 2025 - Aug 2025", description: "Built a dashboard used by 40 recruiters." }],
  projects: [], certifications: [], achievements: [],
});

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
});

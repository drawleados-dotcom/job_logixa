import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { analyzeResume } from "@/lib/ats/analyze";
import { extractResume } from "@/lib/ats/extract";
import { generateResumePdf, layoutResume, type ResumeData } from "@/lib/pdf";
import { RESUME_KIND_IDS, RESUME_PAGE, RESUME_TEMPLATES, templatesFor } from "@/lib/resume-templates";
import { buildResume, downloadResume, previewResume, resumeBuilderStart, resumeLinks } from "@/lib/services/student";
import { makeStudent, resetDb } from "./helpers";

const resume = (over: Partial<ResumeData> = {}): ResumeData => ({
  fullName: "Rahul Verma", headline: "Front-end developer", email: "rahul@student.test", phone: "+91 98765 43210", location: "Chennai, Tamil Nadu, India",
  links: "https://linkedin.com/in/rahul · https://github.com/rahul", summary: "Final-year CSE student who builds web apps.", skills: ["React", "TypeScript", "SQL"],
  education: [{ degree: "B.E.", institution: "Anna Tech University", fieldOfStudy: "Computer Science", startYear: 2022, endYear: 2026, grade: "8.4" }],
  experience: [{ title: "Web Intern", company: "Nimbus Labs", location: "Bengaluru", period: "Jun 2025 - Aug 2025", description: "Built a dashboard used by 40 recruiters." }],
  projects: [{ title: "Campus Map", description: "Indoor maps for students.", skills: ["React"], links: "https://github.com/rahul/map" }],
  certifications: [{ name: "AWS Cloud Practitioner", issuer: "Amazon", year: "2025" }], achievements: [{ title: "Hackathon winner", description: "First of 80 teams" }],
  ...over,
});
const texts = (l: Awaited<ReturnType<typeof layoutResume>>) => l.flat().filter((o) => o.kind === "text");

// A 1×1 PNG, as a profile photo.
const PHOTO = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC", "base64"));

describe.each(RESUME_TEMPLATES)("$id template", ({ id: template, kinds, photo }) => {
  it("has every detail as readable text, in one column unless it has a side column", async () => {
    const extracted = await extractResume(await generateResumePdf(resume(), template, kinds[0]), "application/pdf");
    for (const s of ["Rahul Verma", "Front-end developer", "Nimbus Labs", "Anna Tech University", "Campus Map", "AWS Cloud Practitioner", "Hackathon winner"]) expect(extracted.text).toContain(s);
    expect(extracted).toMatchObject({ pages: 1, layout: { images: 0 } });
    // The ones marked ATS friendly have no photo and one column.
    if (!photo) expect(extracted.layout.multiColumn).toBe(false);
    expect(extracted.layout.links).toEqual(expect.arrayContaining(["mailto:rahul@student.test", "https://linkedin.com/in/rahul", "https://github.com/rahul"]));
    const report = analyzeResume(extracted, { id: "r1", name: template });
    expect(report.contact).toMatchObject({ email: "rahul@student.test" });
  });

  it.each(kinds)("puts the sections in the order of a %s", async (kind) => {
    const extracted = await extractResume(await generateResumePdf(resume(), template, kind), "application/pdf");
    const order = kind === "cv" ? ["EDUCATION", "PROJECTS", "EXPERIENCE"] : ["EXPERIENCE", "PROJECTS", "EDUCATION"];
    const at = order.map((h) => extracted.text.indexOf(h));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("keeps everything on the page, over several pages", async () => {
    const long = `https://example.com/${"a".repeat(300)}`;
    const layout = await layoutResume(resume({
      fullName: "Venkatanarasimharajuvaripeta Subramaniam Krishnamoorthy", links: long, summary: long, skills: Array.from({ length: 40 }, (_, i) => `Skill number ${i}`),
      experience: Array.from({ length: 12 }, (_, i) => ({ title: `Role ${i}`, company: "Nimbus Labs", period: "2025", description: "Built and shipped features for recruiters. ".repeat(12) })),
    }), template, kinds[0]);
    expect(layout.length).toBeGreaterThan(1);
    for (const t of texts(layout)) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width).toBeLessThanOrEqual(RESUME_PAGE.width);
      expect(t.y).toBeGreaterThan(0);
      expect(t.y + t.size).toBeLessThanOrEqual(RESUME_PAGE.height);
    }
  });

  it(photo ? "shows the photo, or the initials without one" : "never shows a photo", async () => {
    const withPhoto = await layoutResume(resume({ photo: { data: PHOTO, url: "/photo.png" } }), template, kinds[0]);
    const photos = withPhoto.flat().filter((o) => o.kind === "photo");
    expect(photos).toHaveLength(photo ? 1 : 0);
    if (!photo) return;
    expect(photos[0]).toMatchObject({ src: "/photo.png" });
    const extracted = await extractResume(await generateResumePdf(resume({ photo: { data: PHOTO, url: null } }), template, kinds[0]), "application/pdf");
    expect(extracted.layout.images).toBe(1);
    expect(texts(await layoutResume(resume(), template, kinds[0])).map((t) => t.text)).toContain("RV");
  });
});

describe("Classic template", () => {
  it("has a line between sections, and none between a heading and its details", async () => {
    const [page] = await layoutResume(resume(), "classic");
    const y = (text: string) => texts([page!]).find((o) => o.text === text)!.y;
    const lines = page!.flatMap((o) => (o.kind === "rect" && o.height < 2 ? [o.y] : []));
    const between = (top: number, bottom: number) => lines.filter((l) => l < top && l > bottom).length;
    expect(between(y("SKILLS"), y("React, TypeScript, SQL"))).toBe(0);
    expect(between(y("React, TypeScript, SQL"), y("EXPERIENCE"))).toBe(1);
    const headings = ["SUMMARY", "SKILLS", "EXPERIENCE", "PROJECTS", "EDUCATION", "CERTIFICATIONS", "ACHIEVEMENTS"].map(y);
    for (let i = 1; i < headings.length; i++) expect(between(headings[i - 1]!, headings[i]!)).toBe(1);
  });
});

describe("Resume builder", () => {
  let student: Actor;
  const details = {
    fullName: "Priya Sharma", email: "priya@student.test", phone: "+91 98765 43210", location: "Chennai", links: "github.com/priya", summary: "Final-year student who builds web apps.", skills: "React, SQL",
    includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true,
  };
  beforeAll(async () => { await resetDb(); student = await makeStudent("Priya Sharma", "priya@student.test"); });

  it("previews every template while details are still missing", async () => {
    const previews = await previewResume(student, { fullName: "Priya Sharma" });
    for (const kind of RESUME_KIND_IDS) {
      // Each kind has its own five templates, Classic in both.
      expect(Object.keys(previews[kind])).toEqual(templatesFor(kind).map((t) => t.id));
      expect(Object.keys(previews[kind])).toHaveLength(5);
      for (const { id } of templatesFor(kind)) expect(texts(previews[kind][id]!).map((t) => t.text)).toContain("Priya Sharma");
    }
  });

  it("starts freshers on the CV and students with work experience on the resume", async () => {
    const studentId = student.studentId!;
    expect((await resumeBuilderStart(student)).kind).toBe("cv");
    await db.experience.create({ data: { studentId, kind: "INTERNSHIP", title: "Intern", company: "Nimbus" } });
    expect((await resumeBuilderStart(student)).kind).toBe("cv");
    await db.experience.create({ data: { studentId, kind: "EMPLOYMENT", title: "Developer", company: "Nimbus" } });
    expect(await resumeBuilderStart(student)).toMatchObject({ kind: "resume", details: { fullName: "Priya Sharma" } });
  });

  it("downloads without saving, and only when the details are complete", async () => {
    expect((await downloadResume(student, { ...details, template: "executive" })).subarray(0, 5).toString()).toBe("%PDF-");
    // A CV template isn't offered for a resume.
    await expect(downloadResume(student, { ...details, template: "campus", kind: "resume" })).rejects.toThrow(/isn't available for a Resume/);
    await expect(downloadResume(student, { ...details, summary: "" })).rejects.toThrow();
    expect(await db.resume.count({ where: { studentId: student.studentId! } })).toBe(0);
  });

  it("saves the chosen template as one of the student's resumes", async () => {
    const saved = await buildResume(student, { ...details, name: "Profile resume", template: "profile" });
    expect(saved).toMatchObject({ name: "Profile resume", source: "BUILDER", isDefault: true, builderData: { template: "profile", kind: "resume" } });
  });

  it("links only to the student's own resumes", async () => {
    const saved = await buildResume(student, { ...details, name: "Classic CV", kind: "cv" });
    expect(await resumeLinks(student, saved.id)).toMatchObject({ pdf: true });
    await expect(resumeLinks(await makeStudent("Rahul Verma", "rahul@student.test"), saved.id)).rejects.toThrow();
  });
});

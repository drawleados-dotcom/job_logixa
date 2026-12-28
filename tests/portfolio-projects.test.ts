import { beforeAll, describe, expect, it } from "vitest";
import { resumeFileName } from "@/lib/utils";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { newNumbers, resumeBreakdown, suggestImprovements, tidyWording } from "@/lib/ats/improve";
import {
  addProjectFile, buildResume, createResumeStart, deleteSection, getApplicantPublicProfile, getProject, getPublicProfile, previewResume, removeProjectFile, resumeTexts, saveImprovedResume,
  saveProject, saveResumeDraft, setProfilePublic, updatePersonal, upsertSection,
} from "@/lib/services/student";
import { readResumeDetails } from "@/lib/services/resume-ats";
import { storage } from "@/lib/storage";
import { makeStudent, resetDb } from "./helpers";

let student: Actor, other: Actor;
beforeAll(async () => {
  await resetDb();
  student = await makeStudent("Ramya Mallidi", "ramya@student.test");
  other = await makeStudent("Arun Kumar", "arun@student.test");
  await updatePersonal(student, { linkedinUrl: "https://linkedin.com/in/ramya", bio: "Computer science graduate who enjoys turning data into decisions." });
});

const full = {
  title: "Sales Analytics Dashboard", projectType: "ACADEMIC", category: "Data Analytics", role: "Data Analyst", startDate: "2024-01-01", endDate: "2024-03-31", status: "COMPLETED", skills: ["SQL", "Excel"],
  description: "Built a dashboard to track regional sales trends.", contribution: "Worked on cleaning sales data.", outcome: "Analyzed 5,000 sales records.", published: true, onResume: true, visibleToEmployers: false,
};
const titles = (p: { projects: { title: string }[] } | null) => p!.projects.map((x) => x.title).sort();
const printed = async (d: object) => JSON.stringify((await previewResume(student, d)).cv.classic);

describe("Portfolio projects", () => {
  it("a draft needs only a title; publishing needs the rest", async () => {
    await expect(saveProject(student, { title: "Half done" }, false)).rejects.toThrow();
    const id = await saveProject(student, { title: "Half done" }, true);
    expect(await getProject(student, id)).toMatchObject({ draft: true, published: false, onResume: false, visibleToEmployers: false });
    await expect(saveProject(student, { ...full, endDate: "2023-01-01" }, false)).rejects.toThrow(/before the start/);
    // Work in progress has no end or outcome yet.
    await saveProject(student, { ...full, id, title: "Ongoing", status: "IN_PROGRESS", endDate: "", outcome: "" }, false);
    expect(await getProject(student, id)).toMatchObject({ draft: false, published: true, endDate: null });
    await deleteSection(student, "project", id);
  });

  it("shows a project only where the student chose", async () => {
    const slug = await setProfilePublic(student, true);
    await saveProject(student, full, false);
    await saveProject(student, { ...full, title: "Employers only", published: false, onResume: false, visibleToEmployers: true }, false);
    await saveProject(student, { title: "Draft one", visibleToEmployers: true }, true);
    // Added before these choices existed: no such fields in the document at all.
    await db.$runCommandRaw({ insert: "Project", documents: [
      { _id: "old-shown", studentId: student.studentId!, title: "Old shown", skills: ["C"], published: true, sortOrder: 0, createdAt: { $date: "2025-01-01T00:00:00Z" } },
      { _id: "old-hidden", studentId: student.studentId!, title: "Old hidden", skills: [], published: false, sortOrder: 0, createdAt: { $date: "2025-01-01T00:00:00Z" } },
    ] });
    expect(titles(await getPublicProfile(slug))).toEqual(["Old shown", "Sales Analytics Dashboard"]);
    expect(titles(await getApplicantPublicProfile(student.studentId!))).toEqual(["Employers only", "Old shown"]);
    expect((await createResumeStart(student)).items.projects.map((p) => p.title).sort()).toEqual(["Old shown", "Sales Analytics Dashboard"]);
    expect((await getProject(student, "old-shown")).evidence).toEqual([]);
  });

  it("publishing a draft from My Profile's short form ends the draft", async () => {
    const d = await db.project.findFirstOrThrow({ where: { title: "Draft one" } });
    await upsertSection(student, "project", { id: d.id, title: "Draft one", skills: "Go", published: true });
    expect(titles(await getApplicantPublicProfile(student.studentId!))).toContain("Draft one");
    await deleteSection(student, "project", d.id);
  });

  it("keeps files with the project, and only its owner can touch them", async () => {
    const { id } = await db.project.findFirstOrThrow({ where: { title: full.title } });
    const file = async (name: string, contentType: string) => { const key = `projects/${student.studentId}/${name}`; await storage().put(key, Buffer.from("x"), contentType); return { key, contentType, size: 1, name }; };
    const a = await file("a.png", "image/png"), b = await file("b.png", "image/png"), pdf = await file("r.pdf", "application/pdf");
    for (const f of [pdf, a, b]) await addProjectFile(student, id, f);
    expect((await getProject(student, id)).imageKey).toBe(a.key);
    await expect(getProject(other, id)).rejects.toThrow();
    await expect(removeProjectFile(other, id, a.key)).rejects.toThrow();
    await expect(saveProject(other, { ...full, id }, false)).rejects.toThrow();
    await expect(removeProjectFile(student, id, "resumes/someone/else.pdf")).rejects.toThrow();
    await removeProjectFile(student, id, a.key);
    const p = await getProject(student, id);
    expect(p.imageKey).toBe(b.key);
    expect(p.files.map((f) => f.name)).toEqual(["r.pdf", "b.png"]);
    await expect(storage().get(a.key)).rejects.toThrow();
  });
});

describe("Create Resume", () => {
  it("leaves out the entries the student unticks, and keeps a draft until next time", async () => {
    const { details } = await createResumeStart(student);
    expect(await printed(details)).toContain("Analyzed 5,000");
    const { id } = await db.project.findFirstOrThrow({ where: { title: full.title } });
    expect(await printed({ ...details, exclude: [id] })).not.toContain("Analyzed 5,000");
    await saveResumeDraft(student, { details: { ...details, summary: "", exclude: [id] }, template: "classic", kind: "cv" });
    const { draft } = await createResumeStart(student);
    expect(draft).toMatchObject({ template: "classic", kind: "cv", details: { summary: "", exclude: [id] } });
    expect((await createResumeStart(other)).draft).toBeNull();
  });
});

describe("Import existing resume", () => {
  it("takes the person's own details, not a project's link or a guessed skill", async () => {
    const { details } = await createResumeStart(student);
    await upsertSection(student, "project", { title: "Sales map", description: "Sales by region", githubUrl: "https://github.com/someone/sales-map", published: true });
    const r = await buildResume(student, { ...details, template: "classic", kind: "cv", name: "Imported" });
    const found = await readResumeDetails({ key: r.fileKey, contentType: r.mimeType, name: r.name });
    expect(found).toMatchObject({ fullName: "Ramya Mallidi", email: "ramya@student.test", summary: details.summary, skills: details.skills });
    expect(found.links).toContain("linkedin.com/in/ramya");
    expect(found.links).not.toContain("github.com");
  });
});

describe("Improve Resume", () => {
  it("suggests wording without inventing anything", () => {
    expect(tidyWording("Worked on cleaning sales data.")).toBe("Cleaned sales data.");
    expect(tidyWording("Built a dashboard for 40 users.")).toBeNull();
    expect(newNumbers("Analyzed 5,000 records", "Analyzed 5000 records in 3 days")).toEqual(["3"]);
    const s = suggestImprovements({ summary: "", skills: ["SQL", "Excel", "Power BI"], role: "Data Analyst", branch: "Computer Science", graduationYear: 2024, items: [{ id: "p", kind: "project", title: "Dashboard", text: "Created a Power BI dashboard." }] }, new Date("2026-01-01"));
    expect(s[0]).toMatchObject({ id: "summary", suggested: "Computer Science graduate skilled in SQL, Excel and Power BI, looking for a Data Analyst role." });
    expect(s[1]).toMatchObject({ id: "p", title: "Achievement Evidence", suggested: null });
    expect(s.map((x) => x.suggested ?? "").join()).not.toContain("[");
  });

  it("marks each area from the report's checks", () => {
    const check = (id: string, status: "pass" | "fail", weight: number) => ({ id, status, weight, category: "contact" as const, label: "", detail: "" });
    expect(resumeBreakdown({ checks: [check("email", "pass", 3), check("phone", "fail", 1), check("summary", "fail", 2)] })).toEqual([{ label: "Contact", score: 75 }, { label: "Summary", score: 0 }]);
  });

  it("saves accepted wording as a new version and leaves the first one, and the profile, alone", async () => {
    const { details } = await createResumeStart(student);
    const first = await buildResume(student, { ...details, template: "classic", kind: "cv", name: "First", makeDefault: true });
    const item = (await resumeTexts(student, first)).items.find((x) => x.title === full.title)!;
    expect(item.text).toContain("Worked on cleaning");
    await expect(saveImprovedResume(student, first.id, { name: "Second", texts: {} })).rejects.toThrow(/at least one/);
    await expect(saveImprovedResume(student, first.id, { name: "Second", texts: { [item.id]: "Built it — [add the result]" } })).rejects.toThrow(/brackets/);
    await expect(saveImprovedResume(other, first.id, { name: "Second", texts: { [item.id]: "Cleaned data" } })).rejects.toThrow();
    const second = await saveImprovedResume(student, first.id, { name: "Second", texts: { [item.id]: "Cleaned 5,000 sales records." } });
    expect((await resumeTexts(student, second)).items.find((x) => x.id === item.id)!.text).toBe("Cleaned 5,000 sales records.");
    expect((await resumeTexts(student, first)).items.find((x) => x.id === item.id)!.text).toContain("Worked on cleaning");
    expect(await db.resume.findMany({ where: { studentId: student.studentId!, isDefault: true }, select: { name: true } })).toEqual([{ name: "Second" }]);
    expect((await db.project.findUniqueOrThrow({ where: { id: item.id } })).contribution).toBe(full.contribution);
  });
});

describe("Resume file names", () => {
  it("end once, whatever the resume is called", () => {
    const pdf = "application/pdf";
    expect(resumeFileName({ name: "My CV", mimeType: pdf })).toBe("My_CV.pdf");
    expect(resumeFileName({ name: "cv.pdf", mimeType: pdf })).toBe("cv.pdf");
    expect(resumeFileName({ name: "cv.PDF", mimeType: "application/msword" })).toBe("cv.docx");
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import type { Actor } from "@/lib/auth/actor";
import { analyzeResume, matchHeading, yearsOfExperience } from "@/lib/ats/analyze";
import { ATS_VERSION, isNotResume } from "@/lib/ats/score";
import { addUploadedResume } from "@/lib/services/student";
import { checkUploadedResume, rescoreOutdated, scoreResume } from "@/lib/services/resume-ats";
import { OTHER_FILES, RESUMES } from "./ats-documents";
import { makeStudent, resetDb } from "./helpers";
import JSZip from "jszip";

const layout = { scannedPages: 0, images: 0, multiColumn: false, tables: 0, textBoxes: 0, headerFooterText: "", links: [] };
const check = (text: string, job?: Parameters<typeof analyzeResume>[2]) => analyzeResume({ kind: "pdf", text, pages: 1, sizeBytes: 50_000, layout }, { id: "r", name: "Resume" }, job, new Date("2026-06-15"));

describe("is the file a resume?", () => {
  it.each(Object.entries(RESUMES))("accepts a resume: %s", (_, text) => expect(check(text).notResume).toBeUndefined());

  it.each(Object.entries(OTHER_FILES))("refuses what isn't one, and gives it no score: %s", (_, text) => {
    const report = check(text);
    expect(report.notResume).toMatch(/resume/);
    expect(report).toMatchObject({ score: 0, baseScore: 0, label: "Not a resume" });
  });

  it("says what is missing, or what the file looks like", () => {
    expect(check("The keeper climbed the hundred steps to light the lamp every evening. ".repeat(20)).notResume).toMatch(/couldn't find an email or phone number, an Education section, an Experience or Projects section or a Skills section/);
    expect(check(OTHER_FILES["job-description"]).notResume).toMatch(/looks like a job description/);
    expect(check("Scan 1").notResume).toMatch(/couldn't read any text/);
  });

  it("doesn't ask it of a resume made in the Resume Builder", () => {
    expect(analyzeResume({ kind: "pdf", text: "Asha Rao\nasha@student.test", pages: 1, sizeBytes: 900, layout }, { id: "r", name: "Built", built: true }).notResume).toBeUndefined();
  });
});

describe("the ATS score", () => {
  const strong = RESUMES["strong-fresher"], score = (text: string) => check(text).baseScore;

  it("tells strong, average and thin resumes apart", () => {
    expect(score(strong)).toBeGreaterThanOrEqual(90);
    expect(score(RESUMES["average-fresher"])).toBeGreaterThanOrEqual(60);
    expect(score(RESUMES["average-fresher"])).toBeLessThan(80);
    expect(score(RESUMES.thin)).toBeLessThan(40);
  });

  it("drops with each thing that is wrong", () => {
    const base = score(strong);
    expect(score(strong.replace(/• (Built|Reduced|Wrote|Presented|Developed|Designed|Automated|Created|Deployed)/g, "• Worked on"))).toBeLessThan(base - 5);
    expect(score(strong.replace(/Languages:.*\nFrameworks:.*\nTools:.*/, "Languages: C, C++, PHP, Ruby\nTools: Photoshop, AutoCAD, SAP, Tally"))).toBeLessThan(base - 3);
  });

  it("is held down, and says why, when something essential is missing", () => {
    expect(check(strong.replace(" | +91 98412 36750", ""))).toMatchObject({ baseScore: 69, held: "Held at 69: no phone number." });
    expect(check(strong.replace(/EDUCATION[\s\S]*?\n\n/, ""))).toMatchObject({ baseScore: 69, held: "Held at 69: no education details." });
    // A heading with nothing under it is not a section.
    expect(check(strong.replace(/SKILLS\n[\s\S]*?\n\n/, "SKILLS\n\n")).held).toMatch(/no skills listed/);
    expect(check(strong).held).toBeUndefined();
  });

  it("reads headings set with spaced-out letters", () => {
    expect(matchHeading("E D U C A T I O N")?.key).toBe("education");
    expect(matchHeading("W O R K  E X P E R I E N C E")?.key).toBe("experience");
  });

  it("adds up the years of experience from the dates", () => {
    const now = new Date("2026-06-15");
    expect(yearsOfExperience("Jan 2024 - Dec 2024", now)).toBe(1);
    expect(yearsOfExperience("Jun 2023 - Present", now)).toBe(3.1);
    expect(yearsOfExperience("01/2022 to 12/2023\nJan 2023 – Dec 2024", now)).toBe(3); // the overlap counts once
    expect(yearsOfExperience("2019 - 2021", now)).toBe(2);
    expect(yearsOfExperience("Two years at a bank", now)).toBeNull();
    const job = { title: "Accountant", text: "Accounting", skills: ["Tally"], experienceMin: 12 };
    expect(check(RESUMES.experienced, job).checks.find((c) => c.id === "job-experience")).toMatchObject({ status: "warn", detail: expect.stringMatching(/add up to 8 years/) });
    expect(check(RESUMES.experienced, { ...job, experienceMin: 5 }).checks.find((c) => c.id === "job-experience")?.status).toBe("pass");
  });
});

describe("uploading a resume", () => {
  const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  let student: Actor;
  const file = async (name: string, text: string) => {
    const zip = new JSZip();
    zip.file("word/document.xml", `<w:document><w:body>${text.split("\n").map((l) => `<w:p><w:r><w:t>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`);
    const data = await zip.generateAsync({ type: "nodebuffer" }), key = `resumes/test/${name}.docx`;
    await storage().put(key, data, DOCX);
    return { key, contentType: DOCX, size: data.length, name };
  };
  beforeAll(async () => { await resetDb(); student = await makeStudent("Asha", "asha@student.test"); });

  it("refuses a file that isn't a resume, and keeps the score of one that is", async () => {
    await expect(checkUploadedResume(await file("jd", OTHER_FILES["job-description"]))).rejects.toThrow(/looks like a job description/);
    await expect(checkUploadedResume({ ...(await file("x", "x")), contentType: "application/pdf" })).rejects.toThrow(/couldn't be read/);
    const good = await file("good", RESUMES["strong-fresher"]), ats = await checkUploadedResume(good);
    const saved = await addUploadedResume(student, good, "", ats);
    expect(saved).toMatchObject({ atsVersion: ATS_VERSION, isDefault: true });
    expect(saved.atsScore).toBeGreaterThanOrEqual(90);
    expect((await scoreResume(saved)).baseScore).toBe(saved.atsScore);
  });

  it("works out again the scores saved before the scoring changed", async () => {
    const jd = await addUploadedResume(student, await file("old-jd", OTHER_FILES["job-description"]));
    const thin = await addUploadedResume(student, await file("old-thin", RESUMES.thin));
    const never = await addUploadedResume(student, await file("never", RESUMES.thin));
    await db.resume.updateMany({ where: { id: { in: [jd.id, thin.id] } }, data: { atsScore: 87 } });
    // They were saved before the version was kept, so they don't have the field at all.
    await db.$runCommandRaw({ update: "Resume", updates: [{ q: { _id: { $in: [jd.id, thin.id, never.id] } }, u: { $unset: { atsVersion: "" } }, multi: true }] });
    const load = () => db.resume.findMany({ where: { id: { in: [jd.id, thin.id, never.id] } }, orderBy: { createdAt: "asc" } });
    const [a, b, c] = await rescoreOutdated(await load());
    expect(isNotResume(a!)).toBe(true);
    expect(b!.atsScore).toBeLessThan(40);
    expect(c).toMatchObject({ atsScore: null, atsVersion: null }); // never checked: still "Check ATS score"
    expect((await load()).map((r) => [r.atsScore, r.atsVersion])).toEqual([[null, ATS_VERSION], [b!.atsScore, ATS_VERSION], [null, null]]);
  });
});

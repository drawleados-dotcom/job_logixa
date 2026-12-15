import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { addStudentDocument, addUploadedResume, buildResume, deleteResume, previewResume, profileCompletion, updateCodingProfiles, updatePersonal, upsertSection } from "@/lib/services/student";
import { makeStudent, resetDb } from "./helpers";

let student: Actor;

beforeAll(async () => {
  await resetDb();
  student = await makeStudent("Priya Sharma", "priya@student.test");
});

const profile = () => db.studentProfile.findUniqueOrThrow({ where: { userId: student.id }, include: { user: true, experiences: true } });

describe("Profile completion", () => {
  it("counts a verified mobile on the account as the phone", async () => {
    await db.user.update({ where: { id: student.id }, data: { phone: "+917000000001", phoneVerifiedAt: new Date() } });
    const p = await db.studentProfile.update({ where: { userId: student.id }, data: { phone: null } });
    const { missing } = await profileCompletion(p.id);
    expect(missing).not.toContain("Mobile number");
  });

  it("leaves Experience out for a fresher and recalculates after each save", async () => {
    const p = await profile();
    const before = await profileCompletion(p.id);
    expect(before.sections.find((s) => s.id === "experience")).toMatchObject({ counted: true, done: false });
    await updatePersonal(student, { fresher: true });
    const after = await profileCompletion(p.id);
    expect(after.sections.find((s) => s.id === "experience")).toMatchObject({ counted: false, done: true, percent: 100 });
    expect(after.percent).toBeGreaterThan(before.percent);
    expect(after.percent).toBeLessThan(100);
    await updatePersonal(student, { fresher: false });
  });

  it("completes Documents with an uploaded resume, not with other documents, and reopens it when the resume is deleted", async () => {
    const p = await profile();
    const documents = async () => (await profileCompletion(p.id)).sections.find((s) => s.id === "documents");
    const file = { key: "test/file.pdf", contentType: "application/pdf", size: 1000, name: "file.pdf" };
    await addStudentDocument(student, "ID_PROOF", file);
    expect(await documents()).toMatchObject({ done: false, percent: 0, missing: ["Resume"] });
    const resume = await addUploadedResume(student, file);
    expect(await documents()).toMatchObject({ done: true, percent: 100 });
    await deleteResume(student, resume.id);
    expect(await documents()).toMatchObject({ done: false, percent: 0 });
  });
});

describe("Profile sections", () => {
  it("saves only the fields a section's dialog sends, and clears the ones sent empty", async () => {
    await updatePersonal(student, { name: "Priya S.", headline: "Front-end developer", bio: "I build web apps.", city: "Chennai", linkedinUrl: "https://linkedin.com/in/priya" });
    // The Links dialog sends only links: an emptied LinkedIn is cleared, the rest is untouched
    await updatePersonal(student, { linkedinUrl: "", githubUrl: "https://github.com/priya", websiteUrl: "" });
    const p = await profile();
    expect(p).toMatchObject({ headline: "Front-end developer", bio: "I build web apps.", city: "Chennai", linkedinUrl: null, githubUrl: "https://github.com/priya", websiteUrl: null });
    expect(p.user.name).toBe("Priya S.");
    // Personal details sent with the bio emptied
    await updatePersonal(student, { name: "Priya Sharma", headline: "Front-end developer", bio: "" });
    expect((await profile()).bio).toBeNull();
  });

  it("rejects a blank name and bad links", async () => {
    await expect(updatePersonal(student, { name: " " })).rejects.toThrow();
    await expect(updatePersonal(student, { githubUrl: "github.com/priya" })).rejects.toThrow();
    await expect(updatePersonal(student, { githubUrl: "https://gitlab.com/priya" })).rejects.toThrow(/GitHub/);
    await expect(updatePersonal(student, { linkedinUrl: "https://example.com/in/priya" })).rejects.toThrow(/LinkedIn/);
    await expect(updatePersonal(student, { facebookUrl: "https://example.com/priya" })).rejects.toThrow(/Facebook/);
    await expect(updatePersonal(student, { hackerrankUrl: "https://leetcode.com/u/priya" })).rejects.toThrow(/HackerRank/);
    await expect(updatePersonal(student, { leetcodeUrl: "https://leetcode.com/problems/two-sum" })).rejects.toThrow(/LeetCode/);
    await expect(updatePersonal(student, { websiteUrl: "javascript:alert(1)" })).rejects.toThrow();
  });

  it("keeps HackerRank and LeetCode links in the coding profiles", async () => {
    await updateCodingProfiles(student, { profiles: [{ platform: "LeetCode", handle: "priya", rating: 1850 }, { platform: "Codeforces", handle: "priya_cf" }] });
    // The same username keeps its rating, other platforms are untouched, and a new one is added
    await updatePersonal(student, { leetcodeUrl: "https://leetcode.com/u/priya/", hackerrankUrl: "https://www.hackerrank.com/profile/priya_hr", facebookUrl: "https://facebook.com/priya" });
    let p = await profile();
    expect(p.facebookUrl).toBe("https://facebook.com/priya");
    expect(p.codingProfiles).toEqual([
      { platform: "LeetCode", handle: "priya", url: "https://leetcode.com/u/priya/", rating: 1850 },
      { platform: "Codeforces", handle: "priya_cf", url: null, rating: null },
      { platform: "HackerRank", handle: "priya_hr", url: "https://www.hackerrank.com/profile/priya_hr", rating: null },
    ]);
    // A dialog that doesn't send them leaves them alone; sent empty, they are removed
    await updatePersonal(student, { city: "Chennai" });
    expect((await profile()).codingProfiles).toHaveLength(3);
    await updatePersonal(student, { leetcodeUrl: "", hackerrankUrl: "" });
    p = await profile();
    expect(p.codingProfiles.map((c) => c.platform)).toEqual(["Codeforces"]);
  });

  it("records internships separately from jobs", async () => {
    await upsertSection(student, "experience", { kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", startDate: "2025-05-01", endDate: "2025-07-31" });
    await upsertSection(student, "experience", { title: "Developer", company: "Drawlead", current: true });
    const kinds = (await profile()).experiences.map((e) => [e.title, e.kind]);
    expect(kinds).toEqual(expect.arrayContaining([["Web intern", "INTERNSHIP"], ["Developer", "EMPLOYMENT"]]));
  });

  it("previews a resume without saving it, and saves the generated one with its template", async () => {
    const input = { template: "modern" as const, name: "Modern resume", fullName: "Priya N", email: "priya@student.test", phone: "9876543210", location: "Chennai", links: "https://github.com/priya", summary: "Student who builds web apps with React.", skills: "React, SQL", includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true, makeDefault: false };
    const where = { studentId: student.studentId! };
    const before = await db.resume.count({ where });
    expect((await previewResume(student, input)).subarray(0, 5).toString()).toBe("%PDF-");
    expect(await db.resume.count({ where })).toBe(before);
    const saved = await buildResume(student, input);
    expect(saved).toMatchObject({ name: "Modern resume", source: "BUILDER", mimeType: "application/pdf" });
    expect(saved.builderData).toMatchObject({ template: "modern" });
    await expect(buildResume(student, { ...input, template: "unknown" as never })).rejects.toThrow();
  });
});

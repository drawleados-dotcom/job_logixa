import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { buildResume, downloadResume, getPublicPortfolio, getPublicProfile, profileCompletion, setProfilePublic, updateAcademic, updatePersonal, upsertSection } from "@/lib/services/student";
import { withCleared } from "@/lib/form-values";
import { academicSchema, personalSchema } from "@/lib/validation/student";
import { makeAdmin, makeCollege, makeStudent, resetDb } from "./helpers";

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

  it("clears every personal detail sent empty and reopens it in the profile strength", async () => {
    const full = { headline: "Developer", bio: "About", dateOfBirth: "2004-11-04", gender: "Female", addressLine: "1 Main Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "India" };
    await updatePersonal(student, full);
    const p = await profile();
    const missing = async () => (await profileCompletion(p.id)).sections.find((s) => s.id === "personal")!.missing;
    const labels = ["Headline", "About me", "Date of birth", "Gender", "Address", "City", "State", "PIN code", "Country"];
    for (const l of labels) expect(await missing()).not.toContain(l);
    await updatePersonal(student, withCleared(personalSchema.parse(Object.fromEntries(Object.keys(full).map((k) => [k, ""])))));
    expect(await profile()).toMatchObject(Object.fromEntries(Object.keys(full).map((k) => [k, null])));
    expect(await missing()).toEqual(expect.arrayContaining(labels));
  });

  it("saves edited academic details, clears the ones sent empty and reopens them in the profile strength", async () => {
    const full = { collegeId: "", collegeName: "PSG College of Technology", degree: "B.E.", branch: "CSE", cgpa: 8.4, graduationYear: 2026, percentage10: 92, percentage12: 88, activeBacklogs: 2 };
    await updateAcademic(student, full);
    const p = await profile();
    expect(p).toMatchObject({ collegeName: full.collegeName, degree: "B.E.", cgpa: 8.4, percentage10: 92, activeBacklogs: 2 });
    const academic = async () => (await profileCompletion(p.id)).sections.find((s) => s.id === "academic")!;
    expect(await academic()).toMatchObject({ done: true });
    const emptied = { ...full, collegeName: "", degree: "", branch: "", cgpa: "", graduationYear: "", percentage10: 90, percentage12: "", activeBacklogs: "" };
    await updateAcademic(student, withCleared(academicSchema.parse(emptied)));
    expect(await profile()).toMatchObject({ collegeId: null, collegeName: null, degree: null, branch: null, cgpa: null, graduationYear: null, percentage10: 90, percentage12: null, activeBacklogs: 0 });
    expect(await academic()).toMatchObject({ done: false, missing: ["Institution", "Degree", "Branch", "CGPA", "Graduation year", "12th / diploma score"] });
  });

  it("a verified student can clear school scores but not what the college manages", async () => {
    const other = await makeStudent("Ravi", "ravi@student.test");
    const college = await makeCollege(await makeAdmin(), "Test College", "tpo@college.test");
    const where = { userId: other.id };
    await db.studentProfile.update({ where, data: { collegeId: college.org!.id, collegeLinkStatus: "VERIFIED", cgpa: 8, degree: "B.E.", percentage10: 90 } });
    await updateAcademic(other, { collegeId: college.org!.id, degree: "", cgpa: "", percentage10: "" });
    expect(await db.studentProfile.findUniqueOrThrow({ where })).toMatchObject({ cgpa: 8, degree: "B.E.", percentage10: null, collegeLinkStatus: "VERIFIED" });
  });

  it("clears the optional fields emptied in an entry", async () => {
    const id = await upsertSection(student, "education", { institution: "City School", degree: "Class 12", grade: "90%", endYear: 2022 });
    await upsertSection(student, "education", { id, institution: "City School", degree: "Class XII", grade: "", endYear: "" });
    expect(await db.education.findUniqueOrThrow({ where: { id } })).toMatchObject({ degree: "Class XII", grade: null, endYear: null });
  });

  it("rejects a blank name and bad links", async () => {
    await expect(updatePersonal(student, { name: " " })).rejects.toThrow();
    await expect(updatePersonal(student, { githubUrl: "github.com/priya" })).rejects.toThrow();
    await expect(updatePersonal(student, { githubUrl: "https://gitlab.com/priya" })).rejects.toThrow(/GitHub/);
    await expect(updatePersonal(student, { linkedinUrl: "https://example.com/in/priya" })).rejects.toThrow(/LinkedIn/);
    await expect(updatePersonal(student, { hackerrankUrl: "https://leetcode.com/u/priya" })).rejects.toThrow(/HackerRank/);
    await expect(updatePersonal(student, { leetcodeUrl: "https://leetcode.com/problems/two-sum" })).rejects.toThrow(/LeetCode/);
    await expect(updatePersonal(student, { websiteUrl: "javascript:alert(1)" })).rejects.toThrow();
  });

  it("keeps HackerRank and LeetCode links in the coding profiles", async () => {
    await db.studentProfile.update({ where: { id: student.studentId! }, data: { codingProfiles: { set: [{ platform: "LeetCode", handle: "priya", url: null, rating: 1850 }, { platform: "Codeforces", handle: "priya_cf", url: null, rating: null }] } } });
    // The same username keeps its rating, other platforms are untouched, and a new one is added
    await updatePersonal(student, { leetcodeUrl: "https://leetcode.com/u/priya/", hackerrankUrl: "https://www.hackerrank.com/profile/priya_hr" });
    let p = await profile();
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

  it("downloads a resume without saving it, and saves the generated one with its template", async () => {
    const input = { template: "executive" as const, name: "Executive resume", fullName: "Priya N", email: "priya@student.test", phone: "9876543210", location: "Chennai", links: "https://github.com/priya", summary: "Student who builds web apps with React.", skills: "React, SQL", includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true, makeDefault: false };
    const where = { studentId: student.studentId! };
    const before = await db.resume.count({ where });
    expect((await downloadResume(student, input)).subarray(0, 5).toString()).toBe("%PDF-");
    expect(await db.resume.count({ where })).toBe(before);
    const saved = await buildResume(student, input);
    expect(saved).toMatchObject({ name: "Executive resume", source: "BUILDER", mimeType: "application/pdf" });
    expect(saved.builderData).toMatchObject({ template: "executive" });
    await expect(buildResume(student, { ...input, template: "unknown" as never })).rejects.toThrow();
  });
});

describe("Public profile link", () => {
  it("is off until the student turns it on, keeps its address, and goes away when turned off", async () => {
    const before = (await profile()).portfolioSlug!;
    const pages = async () => [await getPublicProfile(before), await getPublicPortfolio(before)].map((x) => x !== null);
    expect(await pages()).toEqual([false, false]);
    expect(await setProfilePublic(student, true)).toBe(before);
    expect(await pages()).toEqual([true, true]);
    expect(await setProfilePublic(student, false)).toBe(before);
    expect(await pages()).toEqual([false, false]);
  });

  it("never hands private details or applications to the public profile", async () => {
    const slug = await setProfilePublic(student, true);
    const p = (await getPublicProfile(slug))!;
    expect(Object.keys(p.user).sort()).toEqual(["avatarKey", "name"]);
    for (const k of ["phone", "dateOfBirth", "gender", "addressLine", "pincode", "cgpa", "expectedSalaryMin", "applications", "resumes", "documents"]) expect(p).not.toHaveProperty(k);
    await setProfilePublic(student, false);
  });

  it("has the experience, projects, certificates and achievements, without hidden projects", async () => {
    const studentId = student.studentId!;
    await db.experience.create({ data: { studentId, kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", location: "Chennai", startDate: new Date("2030-05-01"), description: "Built a dashboard." } });
    await db.project.createMany({ data: [{ studentId, title: "Campus map", description: "Indoor maps", skills: ["React"] }, { studentId, title: "Secret", published: false }] });
    await db.certification.create({ data: { studentId, name: "AWS Cloud Practitioner", issuer: "Amazon" } });
    await db.achievement.create({ data: { studentId, title: "Hackathon winner", description: "First of 80 teams" } });
    const p = (await getPublicProfile(await setProfilePublic(student, true)))!;
    expect(p.experiences[0]).toMatchObject({ title: "Web intern", company: "Nimbus Labs" });
    expect(p.experiences[0]).not.toHaveProperty("description");
    expect(p.projects.map((x) => x.title)).toContain("Campus map");
    expect(p.projects.map((x) => x.title)).not.toContain("Secret");
    expect(p.certifications).toMatchObject([{ name: "AWS Cloud Practitioner", issuer: "Amazon" }]);
    expect(p.achievements).toMatchObject([{ title: "Hackathon winner", description: "First of 80 teams" }]);
    await setProfilePublic(student, false);
  });

  it("gives a student without an address one from their name", async () => {
    await db.studentProfile.update({ where: { userId: student.id }, data: { portfolioSlug: null } });
    const slug = await setProfilePublic(student, true);
    expect(slug).toMatch(/^priya/);
    expect(await getPublicPortfolio(slug)).not.toBeNull();
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { profileCompletion, updatePersonal, upsertSection } from "@/lib/services/student";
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
  });

  it("records internships separately from jobs", async () => {
    await upsertSection(student, "experience", { kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", startDate: "2025-05-01", endDate: "2025-07-31" });
    await upsertSection(student, "experience", { title: "Developer", company: "Drawlead", current: true });
    const kinds = (await profile()).experiences.map((e) => [e.title, e.kind]);
    expect(kinds).toEqual(expect.arrayContaining([["Web intern", "INTERNSHIP"], ["Developer", "EMPLOYMENT"]]));
  });
});

import { describe, expect, it } from "vitest";
import { completionMessage, profileStrength, type StrengthInput } from "@/lib/profile-strength";

const project = (title: string) => ({ title, description: `${title}, built end to end.`, skills: ["React"] });
const job = { kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", location: "Chennai", startDate: "2025-05-01", endDate: "2025-07-31", current: false };

const empty: StrengthInput = { skills: [], skillDetails: [], experiences: [], projects: [] };
const full: StrengthInput = {
  name: "Asha Rao", phone: "+919741235680", headline: "Final-year CSE student", bio: "I build web apps.", dateOfBirth: "2004-05-17", gender: "Female",
  addressLine: "12 Beach Road", city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "India",
  collegeName: "PSG College of Technology", degree: "B.E.", branch: "Computer Science", cgpa: 8.4, graduationYear: 2026, percentage10: 92, percentage12: 88,
  skills: [], skillDetails: ["React", "TypeScript", "SQL", "Python", "Git"].map((name) => ({ name })),
  experiences: [job], projects: [project("Campus app"), project("Chat bot")],
  linkedinUrl: "https://www.linkedin.com/in/asha-rao", githubUrl: null, websiteUrl: null,
};
const strength = (input: StrengthInput) => profileStrength(input);
const section = (input: StrengthInput, id: string) => strength(input).sections.find((s) => s.id === id)!;

describe("Profile strength", () => {
  it("is filled inputs over applicable inputs, 0% when empty and never over 100%", () => {
    expect(strength(empty).percent).toBe(0);
    expect(strength(full)).toMatchObject({ percent: 100, missing: [] });
    // 3 more projects, 8 skills: still 100%
    expect(strength({ ...full, projects: [...full.projects, project("A"), project("B"), project("C")], skillDetails: [...full.skillDetails, ...["Go", "Rust", "C"].map((name) => ({ name }))] }).percent).toBe(100);
  });

  it("each section is its required inputs filled / required inputs, Done only at 100%", () => {
    // Academic needs all 7 fields
    const academic = { ...empty, collegeName: "PSG", degree: "B.E.", branch: "CSE" };
    expect(section(academic, "academic")).toMatchObject({ filled: 3, total: 7, percent: 42, done: false, status: "incomplete", missing: ["CGPA", "Graduation year", "10th score", "12th / diploma score"] });
    expect(section({ ...academic, cgpa: 8.1, graduationYear: 2026, percentage10: 90, percentage12: 85 }, "academic")).toMatchObject({ percent: 100, done: true, status: "done" });
    // Personal needs every field: any one missing keeps it, and the overall figure, below 100%
    for (const key of ["name", "phone", "headline", "bio", "dateOfBirth", "gender", "addressLine", "city", "state", "pincode", "country"]) {
      const input = { ...full, [key]: null };
      expect(section(input, "personal")).toMatchObject({ filled: 10, total: 11, percent: 90, done: false, status: "incomplete" });
      expect(strength(input).percent).toBeLessThan(100);
    }
  });

  it("the overall percentage matches the sections: all required inputs filled / all required inputs", () => {
    const s = strength({ ...full, projects: [] });
    const counted = s.sections.filter((x) => x.counted);
    const f = counted.reduce((n, x) => n + x.filled, 0), t = counted.reduce((n, x) => n + x.total, 0);
    expect(s.percent).toBe(Math.floor((f / t) * 100));
    expect(s).toMatchObject({ done: counted.length - 1, counted: counted.length });
  });

  // Scenario 3
  it("needs 3 skills: 2 is 66% and not Done", () => {
    expect(section({ ...full, skillDetails: full.skillDetails.slice(0, 2) }, "skills")).toMatchObject({ percent: 66, done: false, missing: ["1 more skill"] });
    expect(section({ ...full, skillDetails: full.skillDetails.slice(0, 3) }, "skills")).toMatchObject({ percent: 100, done: true });
  });

  // Scenario 1
  it("a fresher's Experience is 100% and left out of the overall percentage", () => {
    const fresher = { ...full, experiences: [], fresher: true };
    expect(section(fresher, "experience")).toMatchObject({ percent: 100, done: true, counted: false });
    expect(strength(fresher).percent).toBe(100);
    // Not a fresher and no experience: counted, empty
    expect(section({ ...full, experiences: [] }, "experience")).toMatchObject({ percent: 0, done: false, counted: true, status: "incomplete" });
    expect(strength({ ...full, experiences: [] }).percent).toBeLessThan(100);
  });

  // Scenario 2
  it("partly filled experience shows its share of applicable fields; End date doesn't apply while working there", () => {
    const partial = { kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", location: null, startDate: null, endDate: null, current: false };
    expect(section({ ...full, experiences: [partial] }, "experience")).toMatchObject({ filled: 3, total: 6, percent: 50, done: false });
    const current = { ...job, endDate: null, current: true };
    expect(section({ ...full, experiences: [current] }, "experience")).toMatchObject({ filled: 5, total: 5, percent: 100, done: true });
  });

  // Scenarios 4 and 5
  it("needs 2 complete projects: 1 project is incomplete, 2 are 100%", () => {
    expect(section({ ...full, projects: [project("Campus app")] }, "projects")).toMatchObject({ percent: 50, done: false, missing: ["Complete 1 more project"] });
    expect(section({ ...full, projects: [project("Campus app"), { title: "Chat bot" }] }, "projects")).toMatchObject({ filled: 4, total: 6, done: false });
    expect(section(full, "projects")).toMatchObject({ percent: 100, done: true });
  });

  it("has no Coding or Documents section", () => {
    expect(strength(full).sections.map((s) => s.id)).toEqual(["personal", "academic", "skills", "experience", "projects", "links"]);
  });

  it("links: none is required, but one that is filled in must be valid", () => {
    const none = { ...full, linkedinUrl: null, githubUrl: null, websiteUrl: null };
    expect(section(none, "links")).toMatchObject({ done: true, counted: false, missing: [] });
    expect(strength(none)).toMatchObject({ percent: 100, missing: [] });
    expect(strength(empty).missing.join()).not.toMatch(/link/i);
    expect(section({ ...full, linkedinUrl: "https://linkedin.com/company/acme" }, "links")).toMatchObject({ done: false, counted: true, missing: ["A valid LinkedIn profile link"] });
    expect(section({ ...full, githubUrl: "https://gitlab.com/asha" }, "links")).toMatchObject({ done: false, missing: ["A valid GitHub link"] });
    expect(section({ ...full, githubUrl: "https://github.com/asha", websiteUrl: "https://asha.dev" }, "links").done).toBe(true);
  });

  // Scenario 10
  it("goes down again when information is deleted", () => {
    const before = strength(full).percent;
    const after = strength({ ...full, projects: full.projects.slice(0, 1), skillDetails: full.skillDetails.slice(0, 2), gender: null });
    expect(after.percent).toBeLessThan(before);
    expect(after.sections.filter((s) => s.counted && !s.done).map((s) => s.id)).toEqual(["personal", "skills", "projects"]);
  });

  it("says what is left in one sentence", () => {
    const say = (over: Partial<StrengthInput>) => completionMessage(strength({ ...full, ...over }));
    expect(say({})).toBe("Your profile is complete.");
    expect(say({ headline: null })).toMatch(/^Your profile is \d+% complete\. Add your professional headline to improve your profile visibility\.$/);
    // Several missing inputs of one kind are named once.
    expect(say({ headline: null, bio: null, percentage10: null, percentage12: null })).toContain("Add your professional headline, summary and education details to");
    expect(say({ city: null, state: null, gender: null })).toContain("Add your personal details and address to");
    expect(completionMessage(strength(empty))).toContain(" and other details to");
  });
});

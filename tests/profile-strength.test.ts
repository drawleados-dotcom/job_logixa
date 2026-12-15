import { describe, expect, it } from "vitest";
import { profileStrength, type StrengthInput } from "@/lib/profile-strength";

const PDF = "application/pdf";
const project = (title: string) => ({ title, description: `${title}, built end to end.`, skills: ["React"] });
const job = { kind: "INTERNSHIP", title: "Web intern", company: "Nimbus Labs", location: "Chennai", startDate: "2025-05-01", endDate: "2025-07-31", current: false };

const empty: StrengthInput = { skills: [], skillDetails: [], experiences: [], projects: [], codingProfiles: [], resumeTypes: [], documentCount: 0 };
const full: StrengthInput = {
  name: "Asha Rao", phone: "+919741235680", headline: "Final-year CSE student", bio: "I build web apps.", dateOfBirth: "2004-05-17", gender: "Female",
  city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "India",
  collegeName: "PSG College of Technology", degree: "B.E.", branch: "Computer Science", cgpa: 8.4, graduationYear: 2026, percentage10: 92, percentage12: 88,
  skills: [], skillDetails: ["React", "TypeScript", "SQL", "Python", "Git"].map((name) => ({ name })),
  experiences: [job], projects: [project("Campus app"), project("Chat bot")],
  codingProfiles: [], resumeTypes: [PDF], documentCount: 0,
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
    // Academic needs 5: 3 of them is 60%
    const academic = { ...empty, collegeName: "PSG", degree: "B.E.", branch: "CSE" };
    expect(section(academic, "academic")).toMatchObject({ filled: 3, total: 5, percent: 60, done: false, status: "partial", missing: ["CGPA", "Graduation year"] });
    expect(section({ ...academic, cgpa: 8.1, graduationYear: 2026 }, "academic")).toMatchObject({ percent: 100, done: true });
    // Personal needs 5; optional fields (headline, 10th score, …) don't count either way
    expect(section({ ...full, gender: null }, "personal")).toMatchObject({ filled: 4, total: 5, percent: 80, done: false, missing: ["Gender"] });
    expect(strength({ ...full, headline: null, bio: null, state: null, percentage10: null, percentage12: null }).percent).toBe(100);
  });

  it("the overall percentage matches the sections: all required inputs filled / all required inputs", () => {
    const s = strength({ ...full, projects: [] });
    const counted = s.sections.filter((x) => x.counted);
    const f = counted.reduce((n, x) => n + x.filled, 0), t = counted.reduce((n, x) => n + x.total, 0);
    expect(s.percent).toBe(Math.floor((f / t) * 100));
    expect(s).toMatchObject({ done: counted.length - 1, counted: counted.length });
  });

  // Scenario 3
  it("needs 3 skills: 2 is 67% and not Done", () => {
    expect(section({ ...full, skillDetails: full.skillDetails.slice(0, 2) }, "skills")).toMatchObject({ percent: 66, done: false, missing: ["1 more skill"] });
    expect(section({ ...full, skillDetails: full.skillDetails.slice(0, 3) }, "skills")).toMatchObject({ percent: 100, done: true });
  });

  // Scenario 1
  it("a fresher's Experience is 100% and left out of the overall percentage", () => {
    const fresher = { ...full, experiences: [], fresher: true };
    expect(section(fresher, "experience")).toMatchObject({ percent: 100, done: true, counted: false });
    expect(strength(fresher).percent).toBe(100);
    // Not a fresher and no experience: counted, empty
    expect(section({ ...full, experiences: [] }, "experience")).toMatchObject({ percent: 0, done: false, counted: true, status: "empty" });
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

  // Scenarios 6 and 7
  it("coding profiles and documents are optional and never lower the percentage", () => {
    expect(strength({ ...full, codingProfiles: [], documentCount: 0 }).percent).toBe(100);
    expect(section(full, "coding")).toMatchObject({ optional: true, counted: false, done: false, status: "empty" });
    expect(section(full, "documents")).toMatchObject({ optional: true, counted: false, done: false, status: "reminder" });
    expect(section({ ...full, documentCount: 2 }, "documents")).toMatchObject({ done: true, status: "done" });
    expect(section({ ...full, codingProfiles: [{ handle: "asha" }] }, "coding").status).toBe("done");
  });

  // Scenarios 8 and 9
  it("the resume is required and must be a PDF or Word file", () => {
    expect(section(full, "resume")).toMatchObject({ done: true, percent: 100 });
    expect(section({ ...full, resumeTypes: [] }, "resume")).toMatchObject({ done: false, status: "empty", missing: ["Resume"] });
    expect(section({ ...full, resumeTypes: ["image/png"] }, "resume").done).toBe(false);
    expect(strength({ ...full, resumeTypes: [] }).percent).toBeLessThan(100);
  });

  it("links: LinkedIn is required; GitHub, Facebook and a portfolio are optional but must be valid", () => {
    expect(section({ ...full, linkedinUrl: null }, "links")).toMatchObject({ done: false, missing: ["LinkedIn profile"] });
    expect(section({ ...full, linkedinUrl: "https://linkedin.com/company/acme" }, "links").done).toBe(false);
    expect(section({ ...full, githubUrl: "https://gitlab.com/asha" }, "links")).toMatchObject({ done: false, missing: ["A valid GitHub link"] });
    expect(section({ ...full, facebookUrl: "https://example.com/asha" }, "links")).toMatchObject({ done: false, missing: ["A valid Facebook link"] });
    expect(section({ ...full, githubUrl: "https://github.com/asha", facebookUrl: "https://www.facebook.com/asha", websiteUrl: "https://asha.dev" }, "links").done).toBe(true);
  });

  // Scenario 10
  it("goes down again when information is deleted", () => {
    const before = strength(full).percent;
    const after = strength({ ...full, projects: full.projects.slice(0, 1), skillDetails: full.skillDetails.slice(0, 2), gender: null });
    expect(after.percent).toBeLessThan(before);
    expect(after.sections.filter((s) => s.counted && !s.done).map((s) => s.id)).toEqual(["personal", "skills", "projects"]);
  });
});

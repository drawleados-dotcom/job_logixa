import { describe, expect, it } from "vitest";
import { profileStrength, type StrengthInput } from "@/lib/profile-strength";

const empty: StrengthInput = { skills: [], skillDetails: [], experienceCount: 0, projectCount: 0, codingProfiles: [], resumeCount: 0, documentKinds: [] };
const full: StrengthInput = {
  name: "Asha Rao", phone: "+919741235680", headline: "Final-year CSE student", bio: "I build web apps.", dateOfBirth: "2004-05-17", gender: "Female",
  city: "Chennai", state: "Tamil Nadu", pincode: "600001", country: "India",
  collegeName: "PSG College of Technology", degree: "B.E.", branch: "Computer Science", cgpa: 8.4, graduationYear: 2026, percentage10: 92, percentage12: 88,
  skills: [], skillDetails: ["React", "TypeScript", "SQL", "Python", "Git"].map((name) => ({ name })),
  experienceCount: 1, projectCount: 1, codingProfiles: [{ handle: "asha", url: null }], resumeCount: 1, documentKinds: ["MARKSHEET", "ID_PROOF"],
  linkedinUrl: "https://www.linkedin.com/in/asha-rao", githubUrl: "https://github.com/asha", websiteUrl: null,
};
const section = (input: StrengthInput, id: string) => profileStrength(input).sections.find((s) => s.id === id)!;

describe("Profile strength", () => {
  it("is 0% for an empty profile and 100% only when every section is complete", () => {
    expect(profileStrength(empty).percent).toBe(0);
    expect(profileStrength(full)).toMatchObject({ percent: 100, missing: [] });
    // 8 of 9 sections rounds down, never up to 100
    expect(profileStrength({ ...full, resumeCount: 0 }).percent).toBe(88);
  });

  it("needs every required personal and academic field", () => {
    expect(section({ ...full, gender: "" }, "personal")).toMatchObject({ done: false, missing: ["Gender"] });
    expect(section({ ...full, phone: null }, "personal").missing).toEqual(["Mobile number"]);
    expect(section({ ...full, percentage12: null }, "academic")).toMatchObject({ done: false, missing: ["12th / diploma score"] });
    expect(section({ ...full, collegeName: null, collegeId: "org1" }, "academic").done).toBe(true);
  });

  it("needs at least 5 skills", () => {
    expect(section({ ...full, skillDetails: full.skillDetails.slice(0, 4) }, "skills")).toMatchObject({ done: false, missing: ["1 more skill (5 needed)"] });
    expect(section({ ...full, skillDetails: [], skills: ["a", "b", "c", "d", "e"] }, "skills").done).toBe(true);
  });

  it("accepts fresher instead of experience, and not-applicable instead of a coding profile", () => {
    expect(section({ ...full, experienceCount: 0 }, "experience").done).toBe(false);
    expect(section({ ...full, experienceCount: 0, fresher: true }, "experience").done).toBe(true);
    expect(section({ ...full, codingProfiles: [] }, "coding").done).toBe(false);
    expect(section({ ...full, codingProfiles: [{ handle: "asha", url: "not a url" }] }, "coding").done).toBe(false);
    expect(section({ ...full, codingProfiles: [], noCodingProfiles: true }, "coding").done).toBe(true);
  });

  it("needs every required document type", () => {
    expect(section({ ...full, documentKinds: ["MARKSHEET", "CERTIFICATE"] }, "documents")).toMatchObject({ done: false, missing: ["ID proof"] });
  });

  it("needs a valid LinkedIn profile, and valid optional links", () => {
    expect(section({ ...full, linkedinUrl: null }, "links").missing).toEqual(["LinkedIn profile"]);
    expect(section({ ...full, linkedinUrl: "https://linkedin.com/company/acme" }, "links").done).toBe(false);
    expect(section({ ...full, githubUrl: "https://gitlab.com/asha" }, "links").missing).toEqual(["A valid GitHub link"]);
    expect(section({ ...full, githubUrl: null, websiteUrl: "https://asha.dev" }, "links").done).toBe(true);
  });
});

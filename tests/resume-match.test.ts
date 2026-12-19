import JSZip from "jszip";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { readSkills, skillsMatch, uniqueSkills } from "@/lib/ats/resume-skills";
import { createJob, searchJobs } from "@/lib/services/jobs";
import { addAiResumeSkills, resumeSkills } from "@/lib/services/resume-ats";
import { addUploadedResume, setDefaultResume, updatePreferences } from "@/lib/services/student";
import { storage } from "@/lib/storage";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class RateLimitError extends APIError {}
  return { default: class { static APIError = APIError; static RateLimitError = RateLimitError; beta = { messages: { create } }; } };
});

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const RESUME = `Priya Sharma
priya@student.test | +91 98765 43210 | linkedin.com/in/priya
PROJECTS
Built a store with ReactJS and a REST API in Express.js, saving orders in MongoDB for 200 users
SKILLS
Languages: Java, JavaScript
Tools: Git, Zoho Books
EDUCATION
B.E. Computer Science, 2026`;

let company: Actor, student: Actor, studentId: string;
const ids: Record<string, string> = {};

async function addResume(text: string, name = "cv.docx") {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document><w:body>${text.split("\n").map((l) => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`);
  const data = await zip.generateAsync({ type: "nodebuffer" });
  const key = `resumes/test/${Date.now()}-${Math.random()}.docx`;
  await storage().put(key, data, DOCX);
  return addUploadedResume(student, { key, contentType: DOCX, size: data.length, name });
}
const list = async (view: string, over: object = {}) => { const r = await searchJobs(student, { view, ...over }); return { ...r, ids: r.items.map((j) => j.id) }; };

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  student = await makeStudent("Priya Sharma", "priya@student.test");
  studentId = (await db.studentProfile.findUniqueOrThrow({ where: { userId: student.id } })).id;
  // Only roles are asked for, so the employer's rules and the role decide who is eligible, not the profile's skills.
  await updatePreferences(student, { preferredRoles: ["Software Engineer"], preferredLocations: [], skills: [], preferredWorkModes: [], preferredJobTypes: [] });
  const jobs = {
    full: jobInput({ title: "Software Engineer", skills: "React.js, MongoDB" }),
    half: jobInput({ title: "Software Engineer", skills: "Java, Kubernetes" }),
    none: jobInput({ title: "Software Engineer", skills: "Rust, Go" }),
    notEligible: jobInput({ title: "Software Engineer", skills: "React", minCgpa: 9.9 }),
  };
  for (const [k, v] of Object.entries(jobs)) ids[k] = (await createJob(company, { ...v, questions: [] }, { publish: true })).id;
});
afterEach(() => { create.mockReset(); delete process.env.ANTHROPIC_API_KEY; });

describe("Skills in a resume", () => {
  it("finds known skills anywhere, and anything else listed under Skills, but not the contact details", () => {
    const skills = readSkills(RESUME);
    expect(skills).toEqual(expect.arrayContaining(["React", "Express.js", "MongoDB", "REST APIs", "Java", "JavaScript", "Git", "Zoho Books"]));
    expect(skills.join(" ")).not.toMatch(/priya|98765|linkedin|Computer Science|2026/i);
  });

  it("matches a job's skills whatever the spelling", () => {
    expect(skillsMatch(["React.js", "node js", "Rust"], ["ReactJS", "Node.js"])).toEqual({ percent: 67, matched: ["React.js", "node js"] });
    expect(skillsMatch([], ["React"])).toBeNull();
    expect(uniqueSkills(["React", "Java", "ReactJS", "java"])).toEqual(["React", "Java"]);
  });
});

describe("Recommended and eligible jobs", () => {
  it("without a resume or skills, recommends every eligible job", async () => {
    const r = await list("recommended");
    expect(r.ids.sort()).toEqual([ids.full, ids.half, ids.none].sort());
    expect(r.basis).toMatchObject({ from: null, resume: null });
  });

  it("recommends the eligible jobs the resume has the skills for, best first; Eligible lists them all", async () => {
    await addResume(RESUME);
    const r = await list("recommended");
    expect(r.ids).toEqual([ids.full, ids.half]);
    expect(r.items.map((j) => j.skillsMatch)).toEqual([{ percent: 100, matched: ["React.js", "MongoDB"] }, { percent: 50, matched: ["Java"] }]);
    expect(r.basis).toMatchObject({ from: "resume", resume: { name: "cv.docx", ai: false } });
    const e = await list("eligible");
    expect(e.ids.sort()).toEqual([ids.full, ids.half, ids.none].sort());
    expect([r.counts, e.counts]).toEqual(Array(2).fill({ recommended: 2, eligible: 3, all: 4, applied: 0, rejected: 0, withdrawn: 0 }));
  });

  it("reads a resume once, and follows the default one", async () => {
    const get = vi.spyOn(storage(), "get");
    await list("recommended");
    expect(get).not.toHaveBeenCalled();
    const rust = await addResume("Priya Sharma\nSKILLS\nRust, Golang", "rust.docx");
    expect((await list("recommended")).ids).toEqual([ids.full, ids.half]); // not the default yet
    await setDefaultResume(student, rust.id);
    expect((await list("recommended")).ids).toEqual([ids.none]);
    expect(get).toHaveBeenCalledTimes(1);
    get.mockRestore();
  });

  it("uses the profile's skills when the file can't be read, and tries a missing file again", async () => {
    await db.studentProfile.update({ where: { id: studentId }, data: { skills: { set: ["Java"] } } });
    const key = `resumes/test/missing-${Date.now()}.pdf`; // its own name each run: test files stay on disk
    const broken = await addUploadedResume(student, { key, contentType: "application/pdf", size: 1, name: "gone.pdf" });
    await setDefaultResume(student, broken.id);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await list("recommended")).basis).toMatchObject({ from: "profile", skills: ["Java"] });
    log.mockRestore();
    expect((await db.resume.findUniqueOrThrow({ where: { id: broken.id } })).skillsReadAt).toBeNull();
    await storage().put(key, Buffer.from("not a pdf"), "application/pdf");
    expect(await resumeSkills(studentId)).toMatchObject({ skills: [] });
    expect((await db.resume.findUniqueOrThrow({ where: { id: broken.id } })).skillsReadAt).not.toBeNull();
    await db.studentProfile.update({ where: { id: studentId }, data: { skills: { set: [] } } });
  });
});

describe("Matching with AI", () => {
  const answer = (skills: unknown, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text: JSON.stringify({ skills }) }] });

  it("is off without a key", async () => {
    await setDefaultResume(student, (await addResume(RESUME, "ai.docx")).id);
    await expect(addAiResumeSkills(studentId)).rejects.toThrow(/isn't switched on/);
    expect(create).not.toHaveBeenCalled();
  });

  it("leaves the resume as it was when the AI declines or answers badly", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const before = await resumeSkills(studentId);
    for (const bad of [answer([], "refusal"), answer("React"), { stop_reason: "end_turn", content: [{ type: "text", text: "Sorry" }] }]) {
      create.mockResolvedValueOnce(bad);
      await expect(addAiResumeSkills(studentId)).rejects.toThrow(/couldn't read this resume/);
    }
    expect(await resumeSkills(studentId)).toEqual(before);
  });

  it("adds the skills the AI finds, without sending contact details, once per resume", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    create.mockResolvedValue(answer(["Node.js", "reactjs", "Kubernetes"]));
    await addAiResumeSkills(studentId);
    const sent = JSON.stringify(create.mock.calls[0]);
    expect(sent).toContain("REST API in Express.js");
    expect(sent).not.toMatch(/priya@student|98765|linkedin\.com/);
    const read = (await resumeSkills(studentId))!;
    expect(read.ai).toBe(true);
    expect(read.skills).toEqual(expect.arrayContaining(["React", "MongoDB", "Node.js", "Kubernetes"]));
    expect(read.skills).not.toContain("reactjs");
    expect((await list("recommended")).items.map((j) => j.skillsMatch!.percent)).toEqual([100, 100]);
    await addAiResumeSkills(studentId);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

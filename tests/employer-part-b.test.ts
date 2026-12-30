import { beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { db } from "@/lib/db";
import { periodStart, toApplied } from "@/lib/periods";
import { applyToJob } from "@/lib/services/applications";
import { bottleneckReport } from "@/lib/services/bottlenecks";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { recommendedStudents, saveCandidate, searchTalent } from "@/lib/services/talent";
import { automaticTasks, taskCounts } from "@/lib/services/tasks";
import { dayKey } from "@/lib/calendar-days";
import { future, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

const names = (r: { name: string }[]) => r.map((x) => x.name).sort();

describe("Talent Discovery filters, automatic tasks, recommended students, bottleneck period", () => {
  let owner: Actor, other: Actor, asha: Actor, jobId: string, appId: string;
  beforeAll(async () => {
    await resetDb();
    const admin = await makeAdmin();
    owner = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
    other = await makeCompany(admin, "Orbit", "hr@orbit.test");
    const college = (await makeCollege(admin, "Coast University", "tpo@coast.test")).org!.id;
    jobId = (await createJob(owner, jobInput({ title: "Engineer", questions: [], skills: "React", preferredSkills: "", eligibleDegrees: ["B.E."], graduationYears: "2026", minCgpa: "", deadline: future(60) } as never), { publish: true })).id;
    const student = async (name: string, over: object) => {
      const s = await makeStudent(name, `${name.toLowerCase()}@student.test`, { skills: "React", preferredRoles: "Engineer" });
      await db.studentProfile.update({ where: { id: s.studentId! }, data: { openToRecruiters: true, degree: "B.E.", graduationYear: 2026, availability: "AFTER_GRADUATION", ...over } });
      return s;
    };
    asha = await student("Asha", { availability: "IMMEDIATE" });
    await student("Bala", { availability: "FROM_DATE", availableFrom: future(-3), degree: "b.e.", createdAt: future(-70) });
    await student("Chitra", { availability: "FROM_DATE", availableFrom: future(30), graduationYear: 2027 }); // batch not eligible
    await student("Dev", { degree: "M.Sc" }); // degree not eligible
    await student("Esha", { skills: ["Excel"] }); // doesn't match
    await student("Farid", { openToRecruiters: false });
    await student("Gita", { preferredRoles: ["Accountant"] }); // couldn't apply: not a role they want
    await student("Hari", { collegeId: college, collegeLinkStatus: "VERIFIED" });
  }, 120_000);

  it("filters by degree, graduation year, availability and verified skill", async () => {
    const find = async (f: object) => names((await searchTalent(owner, f)).items);
    expect(await find({ degree: "M.Sc" })).toEqual(["Dev"]);
    expect(await find({ graduationYear: "2027" })).toEqual(["Chitra"]);
    expect(await find({ availability: "IMMEDIATE" })).toEqual(["Asha", "Bala"]); // Bala's date has come
    expect(await find({ skill: "React" })).toEqual([]); // nothing backs it yet
    await db.certification.create({ data: { studentId: asha.studentId!, name: "React Developer", issuer: "Meta" } as never });
    expect(await find({ skill: "react" })).toEqual(["Asha"]);
    expect(await find({ skill: "react", degree: "M.Sc" })).toEqual([]);
  });

  it("counts each card the same as the list it opens, whatever is filtered", async () => {
    await saveCandidate(owner, asha.studentId!, true);
    const r = await searchTalent(owner, { degree: "M.Sc" });
    expect([r.savedCount, r.newCount, r.availableCount]).toEqual([1, 6, 2]);
    expect((await searchTalent(owner, { saved: "1" })).total).toBe(r.savedCount);
    expect((await searchTalent(owner, { joined: "1" })).total).toBe(r.newCount);
    expect((await searchTalent(owner, { availability: "IMMEDIATE" })).total).toBe(r.availableCount);
    expect([r.degrees, r.graduationYears]).toEqual([expect.arrayContaining(["M.Sc"]), [2027, 2026]]);
    expect(r.degrees).toHaveLength(2); // "B.E." and "b.e." are one choice
    expect((await searchTalent(other, {})).savedCount).toBe(0);
  });

  it("recommends students for a job who are open to recruiters, may apply and haven't", async () => {
    expect(names(await recommendedStudents(owner, jobId))).toEqual(["Asha", "Bala", "Hari"]);
    expect((await recommendedStudents(owner, jobId))[0]!.name).toBe("Asha"); // the verified skill counts for more
    await db.job.update({ where: { id: jobId }, data: { collegeRestriction: "NO_COLLEGE_APPLICANTS" } });
    expect(names(await recommendedStudents(owner, jobId))).toEqual(["Asha", "Bala"]);
    await db.job.update({ where: { id: jobId }, data: { collegeRestriction: "OPEN_TO_ALL" } });
    const r = await addUploadedResume(asha, { key: "resumes/a.pdf", contentType: "application/pdf", size: 1, name: "a.pdf" });
    appId = (await applyToJob(asha, { jobId, resumeId: r.id, answers: {} })).id;
    expect(names(await recommendedStudents(owner, jobId))).toEqual(["Bala", "Hari"]);
    await expect(recommendedStudents(other, jobId)).rejects.toThrow();
  });

  it("lists automatic tasks while there is work, saves nothing and notifies nobody", async () => {
    const before = await db.notification.count();
    expect((await automaticTasks(owner)).map((t) => [t.key, t.title, t.priority])).toEqual([["screening", "Review 1 new application", "MEDIUM"]]);
    await db.application.update({ where: { id: appId }, data: { stageChangedAt: future(-30), appliedAt: future(-40) } });
    await db.job.update({ where: { id: jobId }, data: { deadline: new Date(`${dayKey(future(3))}T00:00:00Z`) } });
    expect((await automaticTasks(owner)).map((t) => [t.key, t.priority])).toEqual([["screening", "HIGH"], ["status", "HIGH"], ["jobs", "MEDIUM"]]);
    const interviewer = { ...owner, memberRole: "INTERVIEWER" } as Actor;
    expect(await automaticTasks(interviewer)).toEqual([]);
    expect(await automaticTasks(other)).toEqual([]);
    expect(await taskCounts(owner.org!.id)).toEqual({ overdue: 0, today: 0, inProgress: 0, completed: 0 });
    expect(await db.notification.count()).toBe(before);
    await db.application.update({ where: { id: appId }, data: { stage: "REJECTED" } });
    expect((await automaticTasks(owner)).map((t) => t.key)).toEqual(["jobs"]);
    await db.application.update({ where: { id: appId }, data: { stage: "NEW" } });
  });

  it("narrows the bottleneck report to candidates who applied in the period, everyone in progress by default", async () => {
    const active = async (range?: string) => (await bottleneckReport(owner, new Date(), periodStart(toApplied(range)))).activeCandidates;
    expect([await active(), await active("XYZ"), await active("1m"), await active("3m")]).toEqual([1, 1, 0, 1]); // applied 40 days ago
  });
});

import { db } from "../db";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { careerHealth } from "./career";
import { rescoreOutdated } from "./resume-ats";
import { getSetting } from "./settings";
import { profileCompletion } from "./student";

/** What the Career Health page shows: the dashboard's own score and skill gaps. */
export async function careerHealthPage(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const [completion, resumes, student, on] = await Promise.all([
    profileCompletion(studentId),
    db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1 }),
    db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { skills: true, skillDetails: true, preferredRoles: true } }),
    getSetting("aiReadiness"),
  ]);
  const resume = (on ? await rescoreOutdated(resumes) : resumes)[0] ?? null;
  const skills = student.skillDetails.length ? student.skillDetails : student.skills.map((name) => ({ name, level: null }));
  return { career: await careerHealth(studentId, { roles: student.preferredRoles, skills, profile: completion.percent, resume }) };
}

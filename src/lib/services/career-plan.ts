import type { CareerPlanStep } from "@prisma/client";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { careerHealth, SKILL_TARGET, type KeySkill } from "./career";
import { rescoreOutdated } from "./resume-ats";
import { getSetting } from "./settings";
import { profileCompletion } from "./student";

export const PLAN_DAYS = 30;
export const PLAN_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "DONE"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
/** The ATS score from which a resume needs no work of its own week. */
const GOOD_RESUME = 75;

type Facts = { role: string | null; skills: KeySkill[]; profileMissing: boolean; projects: number; /** Null without a resume; `ats` null when it isn't known. */ resume: { ats: number | null } | null };

/** Four weeks of work from what holds the student back: the widest skill gaps, then a project, the resume and interviews. */
export function buildPlan(f: Facts): CareerPlanStep[] {
  const step = (title: string, note: string, href: string): CareerPlanStep => ({ title, note, href, status: "NOT_STARTED" });
  const gaps = f.skills.filter((s) => s.points < SKILL_TARGET).sort((a, b) => a.points - b.points || b.demand - a.demand);
  const [gap, second] = gaps;
  const learn = (s: KeySkill) => step(s.points ? `Strengthen your ${s.name}` : `Learn ${s.name} fundamentals`, `${s.demand}% of open ${f.role} jobs ask for it. Update its level in your profile as you improve.`, "/student/profile#skills");
  return [
    !f.role ? step("Choose your target role", "Your skill gaps and this plan are based on it.", "/student/profile#preferences")
      : gap ? learn(gap)
      : f.profileMissing ? step("Complete your profile", "Employers see complete profiles first.", "/student/profile")
      : step("Apply to the jobs that fit you best", `Your skills meet the target for ${f.role}.`, "/student/jobs"),
    step(gap ? `Build a project with ${gap.name}` : f.projects ? "Add another project" : "Add your first project", "Put it in your portfolio, with a link employers can open.", "/student/portfolio"),
    !f.resume ? step("Add your resume", "You need one to apply, and jobs are matched to the skills in it.", "/student/resumes")
      : f.resume.ats != null && f.resume.ats >= GOOD_RESUME && second ? learn(second)
      : step("Improve your resume and portfolio", f.resume.ats != null ? `Your resume's ATS score was ${f.resume.ats} out of 100 when this plan was made.` : "Check how well employers' screening software reads your resume.", f.resume.ats != null ? "/student/resumes/ats" : "/student/resumes"),
    step("Get ready for interviews", `Practise explaining your projects and ${f.role ? `the skills a ${f.role} needs` : "your main skills"}.`, "/student/interviews"),
  ];
}

const isOver = (startedOn: Date) => +new Date() - +startedOn >= PLAN_DAYS * 86400_000;

/** The student's plan. A new one is made on the first visit, after 30 days, for another target role, or when they ask (`fresh`). */
async function currentPlan(studentId: string, facts: Facts, fresh = false) {
  const saved = await db.careerPlan.findUnique({ where: { studentId } });
  if (saved && !fresh && saved.role === facts.role && !isOver(saved.startedOn)) return saved;
  const data = { role: facts.role, startedOn: new Date(), steps: buildPlan(facts) };
  try {
    return await db.careerPlan.upsert({ where: { studentId }, create: { studentId, ...data }, update: data });
  } catch (e) {
    // Two tabs opened at once can both create it: the first one's plan stays.
    const other = await db.careerPlan.findUnique({ where: { studentId } });
    if (other) return other;
    throw e;
  }
}

/** What the Career Health page shows: the dashboard's own score and skill gaps. */
async function load(studentId: string) {
  const [completion, resumes, student, projects, on] = await Promise.all([
    profileCompletion(studentId),
    db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1 }),
    db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { skills: true, skillDetails: true, preferredRoles: true } }),
    db.project.count({ where: { studentId } }),
    getSetting("aiReadiness"),
  ]);
  const resume = (on ? await rescoreOutdated(resumes) : resumes)[0] ?? null;
  const skills = student.skillDetails.length ? student.skillDetails : student.skills.map((name) => ({ name, level: null }));
  const career = await careerHealth(studentId, { roles: student.preferredRoles, skills, profile: completion.percent, resume });
  const facts: Facts = { role: career.role, skills: career.keySkills, profileMissing: completion.missing.length > 0, projects, resume: resume && { ats: on ? resume.atsScore : null } };
  return { career, facts };
}

export async function careerHealthPage(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const { career, facts } = await load(studentId);
  return { career, plan: await currentPlan(studentId, facts) };
}

export async function renewPlan(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  await currentPlan(studentId, (await load(studentId)).facts, true);
}

/** `week`: 0–3. */
export async function setPlanStatus(actor: Actor | null, week: number, status: string) {
  const { studentId } = requireStudent(actor);
  if (!(PLAN_STATUSES as readonly string[]).includes(status)) throw new AppError("Choose a status from the list");
  const plan = await db.careerPlan.findUnique({ where: { studentId } });
  if (!plan || !plan.steps[week]) throw new NotFoundError("Plan");
  await db.careerPlan.update({ where: { studentId }, data: { steps: { set: plan.steps.map((s, i) => (i === week ? { ...s, status } : s)) } } });
}

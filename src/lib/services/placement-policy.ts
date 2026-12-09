import type { Job, PlacementPolicy, StudentProfile } from "@prisma/client";
import { placementPolicySchema, type PlacementPolicyInput } from "../validation/placement";
import { db } from "../db";
import { AppError } from "../errors";
import { audit } from "../audit";
import { requireOrg } from "../auth/guards";
import { PLACEMENT_ROLES } from "../permissions";
import type { Actor } from "../auth/actor";
import { formatMoney } from "../utils";

/**
 * College placement policies (requirement 7.2): each college sets rules for its *own verified*
 * students — application restrictions, a multiple-offer policy and drive eligibility thresholds.
 * Platform-level rules (e.g. max active applications in System settings) still apply on top.
 */

/** Pay periods in a year (40-hour weeks for hourly pay). */
export const PERIOD_FACTOR = { YEAR: 1, MONTH: 12, HOUR: 2080 } as const;

/** Annualised pay of a job (full-time roles), used for the dream-offer threshold. */
export function annualPay(job: Pick<Job, "salaryMin" | "salaryMax" | "salaryPeriod">) {
  const top = job.salaryMax ?? job.salaryMin;
  return top == null ? null : top * PERIOD_FACTOR[job.salaryPeriod ?? "YEAR"];
}

type StudentRef = Pick<StudentProfile, "id" | "collegeId" | "collegeLinkStatus" | "placementStatus">;

export async function policyFor(student: Pick<StudentProfile, "collegeId" | "collegeLinkStatus">): Promise<PlacementPolicy | null> {
  if (!student.collegeId || student.collegeLinkStatus !== "VERIFIED") return null;
  const org = await db.organization.findUnique({ where: { id: student.collegeId }, select: { placementPolicy: true } });
  return org?.placementPolicy ?? null;
}

const ACTIVE = ["NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "ON_HOLD"] as const;

/** Throws when the student's college policy does not allow applying to this job. */
export async function assertPolicyAllowsApplication(student: StudentRef, job: Pick<Job, "employmentType" | "salaryMin" | "salaryMax" | "salaryPeriod">) {
  const p = await policyFor(student);
  if (!p) return;
  if (p.maxActiveApplications) {
    const active = await db.application.count({ where: { studentId: student.id, stage: { in: [...ACTIVE] } } });
    if (active >= p.maxActiveApplications) throw new AppError(`Your college allows at most ${p.maxActiveApplications} active applications at a time`);
  }
  if (p.blockAfterPlacement && student.placementStatus === "PLACED" && job.employmentType !== "INTERNSHIP") {
    const pay = annualPay(job);
    if (!p.dreamOfferMinSalary) throw new AppError("Your college's placement policy doesn't allow placed students to apply to further jobs");
    if (pay == null || pay < p.dreamOfferMinSalary) throw new AppError(`You're already placed. Your college only allows "dream" offers of at least ${formatMoney(p.dreamOfferMinSalary)} per year`);
  }
}

/** Multiple-offer policy: limits how many full-time offers a student may accept. */
export async function assertPolicyAllowsOfferAcceptance(student: Pick<StudentProfile, "id" | "collegeId" | "collegeLinkStatus">, job: Pick<Job, "employmentType">) {
  if (job.employmentType === "INTERNSHIP") return;
  const p = await policyFor(student);
  if (!p?.maxOffersPerStudent) return;
  const accepted = await db.offer.count({ where: { status: "ACCEPTED", application: { studentId: student.id, job: { employmentType: { not: "INTERNSHIP" } } } } });
  if (accepted >= p.maxOffersPerStudent) throw new AppError(`Your college allows accepting at most ${p.maxOffersPerStudent} offer${p.maxOffersPerStudent > 1 ? "s" : ""}. Contact your placement office.`);
}

/** Extra drive-eligibility reasons from the college policy (CGPA / backlog thresholds). */
export function policyDriveReasons(p: PlacementPolicy | null | undefined, s: Pick<StudentProfile, "cgpa" | "activeBacklogs">) {
  const reasons: string[] = [];
  if (!p) return reasons;
  if (p.minCgpa != null && (s.cgpa == null || s.cgpa < p.minCgpa)) reasons.push(`College policy: minimum CGPA ${p.minCgpa}`);
  if (p.maxBacklogs != null && s.activeBacklogs > p.maxBacklogs) reasons.push(`College policy: max ${p.maxBacklogs} active backlogs`);
  return reasons;
}

export { placementPolicySchema, type PlacementPolicyInput };

export async function updatePlacementPolicy(actor: Actor | null, input: PlacementPolicyInput) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const v = placementPolicySchema.parse(input);
  if (v.maxOffersPerStudent === 0) throw new AppError("Allow at least one offer, or leave it empty for no limit");
  await db.organization.update({ where: { id: orgId }, data: { placementPolicy: { set: v } } });
  await audit({ actorId: actor!.id, orgId, action: "college.placement_policy_updated", entityType: "Organization", entityId: orgId, meta: v });
  return v;
}

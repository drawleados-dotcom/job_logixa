import { STUDENT_STAGE_LABEL, STUDENT_STEP_LABEL, type StudentStage } from "@/lib/constants";

export type TimelineStep = { label: string; at: Date | null; state: "done" | "current" | "pending" | "closed" };

const BEFORE_INTERVIEW: StudentStage[] = ["APPLIED", "UNDER_REVIEW", "SHORTLISTED", "ASSESSMENT"];
const DECIDED: StudentStage[] = ["SELECTED", "OFFER_RECEIVED", "HIRED", "REJECTED", "WITHDRAWN"];

/**
 * An application's road so far, from its real history, then what is still to come. Employers can skip steps, so only
 * the ones that are sure or that the job lists are shown as pending: an assessment only when its hiring stages have one.
 */
export function timeline({ history, stage, appliedAt, interviews, hiringStages }: {
  history: { createdAt: Date; label: string }[]; stage: StudentStage; appliedAt: Date; interviews: { scheduledAt: Date; createdAt: Date; status: string }[]; hiringStages: string[];
}): TimelineStep[] {
  const steps: TimelineStep[] = [];
  for (const h of history) if (steps.at(-1)?.label !== h.label) steps.push({ label: h.label, at: h.createdAt, state: "done" });
  if (!steps.length) steps.push({ label: STUDENT_STAGE_LABEL.APPLIED, at: appliedAt, state: "done" });
  // Interviews move the stage students see without a change of the application's own stage.
  if (steps.at(-1)!.label !== STUDENT_STEP_LABEL[stage]) {
    const now = new Date();
    const at = stage === "INTERVIEW_COMPLETED" ? interviews.filter((i) => i.status !== "CANCELLED" && i.scheduledAt <= now).map((i) => i.scheduledAt)
      : stage === "INTERVIEW_SCHEDULED" ? interviews.filter((i) => i.status === "SCHEDULED" && i.scheduledAt > now).map((i) => i.createdAt) : [];
    steps.push({ label: STUDENT_STEP_LABEL[stage], at: at.sort((a, b) => +b - +a)[0] ?? null, state: "done" });
  }
  const last = steps.at(-1)!;
  last.label = STUDENT_STAGE_LABEL[stage];
  last.state = stage === "REJECTED" || stage === "WITHDRAWN" ? "closed" : stage === "HIRED" ? "done" : "current";

  const pending: string[] = [];
  if (BEFORE_INTERVIEW.includes(stage)) {
    if (stage !== "ASSESSMENT" && !steps.some((s) => s.label === STUDENT_STEP_LABEL.ASSESSMENT) && hiringStages.some((s) => /assess|aptitude|\btest\b/i.test(s))) pending.push("Assessment");
    pending.push("Interview");
  }
  if (!DECIDED.includes(stage)) pending.push("Final decision");
  if (stage === "SELECTED") pending.push("Offer");
  if (stage === "OFFER_RECEIVED") pending.push("Joining");
  return [...steps, ...pending.map((label) => ({ label, at: null, state: "pending" as const }))];
}

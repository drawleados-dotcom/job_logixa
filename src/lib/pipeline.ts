import type { ApplicationStage } from "@prisma/client";
import { z } from "zod";
import { PIPELINE, SIDE_STAGES, STAGE_LABEL } from "./constants";

/**
 * A company's hiring stages. The owner picks which stages the team uses and what they are called,
 * in Settings; the order is fixed. Safe to import in client components (no database).
 */

/** Stages the hiring flow needs, so they are always on (they can still be renamed). */
export const LOCKED_STAGES: ApplicationStage[] = ["NEW", "OFFER_RELEASED", "HIRED", "REJECTED"];
/** Stages the owner can edit, in the order they appear. Withdrawn is the candidate's own step, so it isn't listed. */
export const EDITABLE_STAGES: ApplicationStage[] = [...PIPELINE, ...SIDE_STAGES].filter((s) => s !== "WITHDRAWN");

export const STAGE_HINT: Partial<Record<ApplicationStage, string>> = {
  NEW: "Where every application starts",
  ASSESSMENT: "Scheduling an assessment moves the candidate here",
  INTERVIEW_1: "Scheduling round 1 moves the candidate here",
  INTERVIEW_2: "Scheduling round 2 moves the candidate here",
  HR_INTERVIEW: "Scheduling an HR interview moves the candidate here",
  OFFER_RELEASED: "Reached by sending an offer",
  HIRED: "Reached when the candidate accepts the offer",
  REJECTED: "Candidates you don't move forward",
  ON_HOLD: "Kept aside, outside the main pipeline",
};

/** What the company's team sees: a name for every stage, and the stages they can move candidates to. */
export type StageSettings = { labels: Record<ApplicationStage, string>; enabled: ApplicationStage[] };

export const DEFAULT_STAGE_SETTINGS: StageSettings = { labels: { ...STAGE_LABEL }, enabled: [...PIPELINE, ...SIDE_STAGES] };

export function toStageSettings(rows: { stage: ApplicationStage; label: string | null; enabled: boolean }[]): StageSettings {
  const labels = { ...STAGE_LABEL };
  const off = new Set<ApplicationStage>();
  for (const r of rows) {
    if (r.label?.trim()) labels[r.stage] = r.label.trim();
    if (!r.enabled && !LOCKED_STAGES.includes(r.stage) && r.stage !== "WITHDRAWN") off.add(r.stage);
  }
  return { labels, enabled: [...PIPELINE, ...SIDE_STAGES].filter((s) => !off.has(s)) };
}

export const pipelineStagesSchema = z.object({
  stages: z.array(z.object({
    stage: z.enum(EDITABLE_STAGES as [ApplicationStage, ...ApplicationStage[]]),
    label: z.string().trim().max(40, "Keep stage names to 40 characters"),
    enabled: z.boolean(),
  })).max(EDITABLE_STAGES.length),
});
export type PipelineStagesInput = z.input<typeof pipelineStagesSchema>;

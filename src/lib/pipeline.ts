import type { ApplicationStage } from "@prisma/client";
import { z } from "zod";
import { PIPELINE, SIDE_STAGES, STAGE_LABEL, TERMINAL_STAGES, canRecruiterMove } from "./constants";

/**
 * A company's hiring stages. The owner picks which stages the team uses, renames them and adds
 * stages of their own (Templates → Hiring stages); the built-in order is fixed. Safe to import in
 * client components (no database).
 *
 * A stage the company adds sits right after one of the built-in stages (`after`) and counts as that
 * stage everywhere outside the company's pipeline: analytics, interviews and offers, and the
 * candidate's own progress. An application in it has `stage = after` and `customStage = key`.
 */

/** Stages the hiring flow needs, so they are always on (they can still be renamed). */
export const LOCKED_STAGES: ApplicationStage[] = ["NEW", "OFFER_RELEASED", "HIRED", "REJECTED"];
/** Stages the owner can edit, in the order they appear. Withdrawn is the candidate's own step, so it isn't listed. */
export const EDITABLE_STAGES: ApplicationStage[] = [...PIPELINE, ...SIDE_STAGES].filter((s) => s !== "WITHDRAWN");
/** A company's own stage can come after any of these (not after an offer is out). */
export const CUSTOM_AFTER: ApplicationStage[] = ["NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED"];
export const MAX_CUSTOM_STAGES = 12;

export const STAGE_HINT: Partial<Record<ApplicationStage, string>> = {
  NEW: "Where every application starts",
  ASSESSMENT: "Scheduling an assessment moves the candidate here",
  INTERVIEW_1: "Scheduling round 1 moves the candidate here",
  INTERVIEW_2: "Scheduling round 2 moves the candidate here",
  HR_INTERVIEW: "Scheduling an HR interview moves the candidate here",
  OFFER_RELEASED: "Reached by sending an offer, or by moving the candidate here",
  HIRED: "Reached by confirming joining, or by moving the candidate here",
  REJECTED: "Candidates you don't move forward",
  ON_HOLD: "Kept aside, outside the main pipeline",
};

export type CustomStage = { key: string; label: string; after: ApplicationStage; enabled: boolean };

/** What the company's team sees: a name for every stage, the stages in use, and the stages it added. */
export type StageSettings = { labels: Record<ApplicationStage, string>; enabled: ApplicationStage[]; custom: CustomStage[] };

export const DEFAULT_STAGE_SETTINGS: StageSettings = { labels: { ...STAGE_LABEL }, enabled: [...PIPELINE, ...SIDE_STAGES], custom: [] };

export function toStageSettings(
  rows: { stage: ApplicationStage; label: string | null; enabled: boolean }[],
  custom: CustomStage[] = [],
): StageSettings {
  const labels = { ...STAGE_LABEL };
  const off = new Set<ApplicationStage>();
  for (const r of rows) {
    if (r.label?.trim()) labels[r.stage] = r.label.trim();
    if (!r.enabled && !LOCKED_STAGES.includes(r.stage) && r.stage !== "WITHDRAWN") off.add(r.stage);
  }
  return { labels, enabled: [...PIPELINE, ...SIDE_STAGES].filter((s) => !off.has(s)), custom: custom.filter((c) => CUSTOM_AFTER.includes(c.after)) };
}

/** Where a candidate can be: a built-in stage, or "custom:<key>" for a stage the company added. */
export type StageTarget = ApplicationStage | `custom:${string}`;
export const customTarget = (key: string): StageTarget => `custom:${key}`;
export const positionOf = (a: { stage: ApplicationStage; customStage?: string | null }): StageTarget => (a.customStage ? customTarget(a.customStage) : a.stage);

export type StageColumn = { id: StageTarget; stage: ApplicationStage; custom: CustomStage | null; label: string; enabled: boolean };

/** Every stage in pipeline order, each company stage right after the stage it follows; side stages last. */
export function orderedStages(s: StageSettings): StageColumn[] {
  const out: StageColumn[] = [];
  for (const stage of [...PIPELINE, ...SIDE_STAGES]) {
    out.push({ id: stage, stage, custom: null, label: s.labels[stage], enabled: s.enabled.includes(stage) });
    for (const c of s.custom.filter((x) => x.after === stage)) out.push({ id: customTarget(c.key), stage, custom: c, label: c.label, enabled: c.enabled });
  }
  return out;
}

export function resolveTarget(s: StageSettings, target: string): StageColumn | null {
  return orderedStages(s).find((c) => c.id === target) ?? null;
}

/** The name the company's team sees for where a candidate is. */
export function stageName(s: StageSettings, a: { stage: ApplicationStage; customStage?: string | null }) {
  const c = a.customStage ? s.custom.find((x) => x.key === a.customStage) : null;
  return c?.label ?? s.labels[a.stage];
}

/** Can a recruiter move a candidate from where they are to `target`? */
export function checkMove(s: StageSettings, from: { stage: ApplicationStage; customStage?: string | null }, target: string): { ok: boolean; reason?: string } {
  const t = resolveTarget(s, target);
  if (!t) return { ok: false, reason: "That stage no longer exists. Refresh and try again." };
  if (positionOf(from) === t.id) return { ok: false, reason: "Candidate is already in this stage" };
  if (!t.enabled) return { ok: false, reason: `${t.label} is turned off in your company's hiring stages` };
  if (from.stage === t.stage) {
    // Between a stage and a company stage that follows it: only the name of where they are changes.
    if (TERMINAL_STAGES.includes(from.stage)) return { ok: false, reason: `${s.labels[from.stage]} applications cannot be moved` };
    return { ok: true };
  }
  return canRecruiterMove(from.stage, t.stage);
}

const label = z.string().trim().min(1, "Give the stage a name").max(40, "Keep stage names to 40 characters");
export const pipelineStagesSchema = z.object({
  stages: z.array(z.object({
    stage: z.enum(EDITABLE_STAGES as [ApplicationStage, ...ApplicationStage[]]),
    label: z.string().trim().max(40, "Keep stage names to 40 characters"),
    enabled: z.boolean(),
  })).max(EDITABLE_STAGES.length),
  /** Stages the company added; a new one has no key yet. */
  custom: z.array(z.object({
    key: z.string().regex(/^[a-z0-9]{4,16}$/).optional(),
    label,
    after: z.enum(CUSTOM_AFTER as [ApplicationStage, ...ApplicationStage[]]),
    enabled: z.boolean(),
  })).max(MAX_CUSTOM_STAGES, `Add up to ${MAX_CUSTOM_STAGES} stages of your own`).default([]),
});
export type PipelineStagesInput = z.input<typeof pipelineStagesSchema>;

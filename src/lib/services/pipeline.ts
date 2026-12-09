import { db } from "../db";
import { AppError } from "../errors";
import { requireOrg } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { activity } from "../audit";
import { STAGE_LABEL } from "../constants";
import { DEFAULT_STAGE_SETTINGS, EDITABLE_STAGES, LOCKED_STAGES, pipelineStagesSchema, toStageSettings, type PipelineStagesInput, type StageSettings } from "../pipeline";

/** The hiring stages a company uses and their names (all stages with default names until the owner changes them). */
export async function getStageSettings(orgId: string | null | undefined): Promise<StageSettings> {
  if (!orgId) return DEFAULT_STAGE_SETTINGS;
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { pipelineStages: true } });
  return toStageSettings(org?.pipelineStages ?? []);
}

/** Company owner only: which stages the team uses and what they are called. */
export async function updateStageSettings(actor: Actor | null, input: PipelineStagesInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ["OWNER"] });
  const v = pipelineStagesSchema.parse(input);
  const byStage = new Map(v.stages.map((s) => [s.stage, s]));
  const rows = EDITABLE_STAGES.map((stage) => {
    const s = byStage.get(stage);
    const label = s?.label && s.label !== STAGE_LABEL[stage] ? s.label : null;
    return { stage, label, enabled: LOCKED_STAGES.includes(stage) || (s?.enabled ?? true) };
  });
  const names = rows.map((r) => (r.label ?? STAGE_LABEL[r.stage]).toLowerCase());
  if (new Set(names).size !== names.length) throw new AppError("Give each stage a different name");
  await db.organization.update({ where: { id: orgId }, data: { pipelineStages: rows } });
  const off = rows.filter((r) => !r.enabled).map((r) => STAGE_LABEL[r.stage]);
  await activity({ orgId, actorId: actor!.id, entityType: "Organization", entityId: orgId, action: "org.pipeline_stages", summary: `Hiring stages updated${off.length ? ` (turned off: ${off.join(", ")})` : ""}` });
  return toStageSettings(rows);
}

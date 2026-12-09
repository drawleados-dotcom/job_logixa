import { db } from "../db";
import { AppError } from "../errors";
import { requireOrg } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { activity } from "../audit";
import { STAGE_LABEL } from "../constants";
import { randomBytes } from "node:crypto";
import { DEFAULT_STAGE_SETTINGS, EDITABLE_STAGES, LOCKED_STAGES, pipelineStagesSchema, toStageSettings, type PipelineStagesInput, type StageSettings } from "../pipeline";

/** The hiring stages a company uses, their names and the stages it added (defaults until the owner changes them). */
export async function getStageSettings(orgId: string | null | undefined): Promise<StageSettings> {
  if (!orgId) return DEFAULT_STAGE_SETTINGS;
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { pipelineStages: true, customStages: true } });
  return toStageSettings(org?.pipelineStages ?? [], org?.customStages ?? []);
}

const newKey = () => `s${randomBytes(5).toString("hex")}`;

/** Company owner only: which stages the team uses, what they are called, and stages of its own. */
export async function updateStageSettings(actor: Actor | null, input: PipelineStagesInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ["OWNER"] });
  const v = pipelineStagesSchema.parse(input);
  const byStage = new Map(v.stages.map((s) => [s.stage, s]));
  const rows = EDITABLE_STAGES.map((stage) => {
    const s = byStage.get(stage);
    const label = s?.label && s.label !== STAGE_LABEL[stage] ? s.label : null;
    return { stage, label, enabled: LOCKED_STAGES.includes(stage) || (s?.enabled ?? true) };
  });

  const current = await getStageSettings(orgId);
  const custom = v.custom.map((c) => ({ key: c.key && current.custom.some((x) => x.key === c.key) ? c.key : newKey(), label: c.label, after: c.after, enabled: c.enabled }));
  const names = [...rows.map((r) => r.label ?? STAGE_LABEL[r.stage]), ...custom.map((c) => c.label)].map((n) => n.toLowerCase());
  if (new Set(names).size !== names.length) throw new AppError("Give each stage a different name");

  // A stage can only be removed once nobody is in it; moving it to after another stage moves its candidates too.
  for (const old of current.custom) {
    const kept = custom.find((c) => c.key === old.key);
    if (kept && kept.after === old.after) continue;
    const n = await db.application.count({ where: { customStage: old.key, job: { orgId } } });
    if (!n) continue;
    if (!kept) throw new AppError(`${n} candidate${n === 1 ? " is" : "s are"} in ${old.label}. Move them to another stage before removing it.`);
    throw new AppError(`${n} candidate${n === 1 ? " is" : "s are"} in ${old.label}. Move them out before placing it after another stage.`);
  }

  await db.organization.update({ where: { id: orgId }, data: { pipelineStages: rows, customStages: custom } });
  const off = [...rows.filter((r) => !r.enabled).map((r) => r.label ?? STAGE_LABEL[r.stage]), ...custom.filter((c) => !c.enabled).map((c) => c.label)];
  const added = custom.filter((c) => !current.custom.some((x) => x.key === c.key)).map((c) => c.label);
  const removed = current.custom.filter((x) => !custom.some((c) => c.key === x.key)).map((c) => c.label);
  const parts = [added.length && `added ${added.join(", ")}`, removed.length && `removed ${removed.join(", ")}`, off.length && `turned off ${off.join(", ")}`].filter(Boolean);
  await activity({ orgId, actorId: actor!.id, entityType: "Organization", entityId: orgId, action: "org.pipeline_stages", summary: `Hiring stages updated${parts.length ? ` (${parts.join("; ")})` : ""}` });
  return toStageSettings(rows, custom);
}

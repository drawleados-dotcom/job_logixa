import type { PartnershipStage } from "@prisma/client";
import { db } from "../db";
import { NotFoundError } from "../errors";
import { activity } from "../audit";
import { requireOrg, PLACEMENT_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { partnershipSchema } from "../validation/college";
import { PARTNERSHIP_STAGES } from "../constants";
import { storage } from "../storage";

export async function upsertPartnership(actor: Actor | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const { id, ...v } = partnershipSchema.parse(input);
  if (v.companyId && !(await db.organization.findFirst({ where: { id: v.companyId, type: "COMPANY" } }))) v.companyId = undefined;
  if (id) {
    const r = await db.partnership.updateMany({ where: { id, collegeId: orgId }, data: { ...v, companyId: v.companyId ?? null } });
    if (!r.count) throw new NotFoundError("Partnership");
    return id;
  }
  const p = await db.partnership.create({ data: { ...v, collegeId: orgId } });
  await activity({ orgId, actorId: actor!.id, entityType: "Partnership", entityId: p.id, action: "partnership.created", summary: `Added partnership prospect ${p.companyName}` });
  return p.id;
}

export async function movePartnership(actor: Actor | null, id: string, stage: PartnershipStage) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  if (!PARTNERSHIP_STAGES.includes(stage)) throw new NotFoundError("Stage");
  const p = await db.partnership.findFirst({ where: { id, collegeId: orgId } });
  if (!p) throw new NotFoundError("Partnership");
  await db.partnership.update({
    where: { id },
    data: { stage, lastInteractionAt: new Date(), ...(stage === "ACTIVE_PARTNER" && !p.startDate ? { startDate: new Date() } : {}) },
  });
  await activity({ orgId, actorId: actor!.id, entityType: "Partnership", entityId: id, action: "partnership.stage", summary: `${p.companyName}: ${p.stage.toLowerCase().replace(/_/g, " ")} → ${stage.toLowerCase().replace(/_/g, " ")}` });
}

export async function setMou(actor: Actor | null, id: string, key: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const p = await db.partnership.findFirst({ where: { id, collegeId: orgId } });
  if (!p) throw new NotFoundError("Partnership");
  if (p.mouKey) await storage().remove(p.mouKey).catch(() => {});
  await db.partnership.update({ where: { id }, data: { mouKey: key } });
}

export async function deletePartnership(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const p = await db.partnership.findFirst({ where: { id, collegeId: orgId } });
  if (!p) throw new NotFoundError("Partnership");
  await db.partnership.delete({ where: { id } });
  if (p.mouKey) await storage().remove(p.mouKey).catch(() => {});
}

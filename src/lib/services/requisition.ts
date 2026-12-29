import { ZodError } from "zod";
import { db } from "../db";
import { NotFoundError } from "../errors";
import { requireOrg, ORG_ADMIN_ROLES, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { activity } from "../audit";
import { currentYear } from "../dates";
import { requisitionSettingsSchema, type RequisitionSettingsInput } from "../validation/requisition";

/** Years a company can pick for its Requisition IDs: this year and the next few. */
export function requisitionYearOptions(now = new Date()) {
  const y = currentYear(now);
  return Array.from({ length: 5 }, (_, i) => y + i);
}

/** First and last letter of the company name: "Drawlead Logixa" → "DA". */
export function defaultRequisitionPrefix(name: string) {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, "");
  if (!letters) return "JOB";
  return letters.length === 1 ? letters : letters[0] + letters[letters.length - 1];
}

export const formatRequisitionId = (prefix: string, year: number, seq: number) => `${prefix}-${year}-${String(seq).padStart(3, "0")}`;

export async function getRequisitionSettings(orgId: string) {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true, reqPrefix: true, reqYear: true } });
  if (!org) throw new NotFoundError("Organization");
  return { prefix: org.reqPrefix || defaultRequisitionPrefix(org.name), year: org.reqYear ?? currentYear() };
}

export async function updateRequisitionSettings(actor: Actor | null, input: RequisitionSettingsInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });
  const v = requisitionSettingsSchema.parse(input);
  await db.organization.update({ where: { id: orgId }, data: { reqPrefix: v.prefix, reqYear: v.year } });
  await activity({ orgId, actorId: actor!.id, entityType: "Organization", entityId: orgId, action: "org.requisition_settings", summary: `Requisition ID format set to ${v.prefix}-${v.year}-###` });
  return v;
}

const counterKey = (orgId: string, prefix: string, year: number) => `${orgId}:${prefix}:${year}`;

/** The ID the next job will most likely get (shown in the form; the real one is reserved on save). */
export async function previewNextRequisitionId(orgId: string) {
  const { prefix, year } = await getRequisitionSettings(orgId);
  const c = await db.requisitionCounter.findUnique({ where: { id: counterKey(orgId, prefix, year) }, select: { seq: true } });
  let seq = (c?.seq ?? 0) + 1;
  while (await db.job.count({ where: { orgId, requisitionId: formatRequisitionId(prefix, year, seq) } })) seq++;
  return formatRequisitionId(prefix, year, seq);
}

/** Atomically reserves the next free number (skips IDs already typed by hand on other jobs). */
export async function reserveRequisitionId(orgId: string) {
  const { prefix, year } = await getRequisitionSettings(orgId);
  const _id = counterKey(orgId, prefix, year);
  for (let i = 0; i < 1000; i++) {
    const res = (await db.$runCommandRaw({
      findAndModify: "RequisitionCounter",
      query: { _id },
      update: { $inc: { seq: 1 }, $setOnInsert: { orgId, prefix, year } },
      upsert: true,
      new: true,
    })) as { value: { seq: number } };
    const id = formatRequisitionId(prefix, year, Number(res.value.seq));
    if (!(await db.job.count({ where: { orgId, requisitionId: id } }))) return id;
  }
  throw new Error("Could not allocate a Requisition ID");
}

/** Another job of this company already using this Requisition ID (case-insensitive), if any. */
export async function findRequisitionConflict(orgId: string, requisitionId: string | null | undefined, excludeJobId?: string) {
  const id = requisitionId?.trim();
  if (!id) return null;
  return db.job.findFirst({
    where: { orgId, requisitionId: { equals: id, mode: "insensitive" }, ...(excludeJobId ? { id: { not: excludeJobId } } : {}) },
    select: { id: true, title: true },
  });
}

export const requisitionTakenMessage = (title: string) => `This Requisition ID is already used by "${title}"`;

/** Throws a field error on requisitionId when the ID belongs to another job. */
export async function assertRequisitionAvailable(orgId: string, requisitionId: string | null | undefined, excludeJobId?: string) {
  const clash = await findRequisitionConflict(orgId, requisitionId, excludeJobId);
  if (clash) throw new ZodError([{ code: "custom", path: ["requisitionId"], message: requisitionTakenMessage(clash.title) }]);
}

export async function checkRequisitionId(actor: Actor | null, requisitionId: string, excludeJobId?: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const clash = await findRequisitionConflict(orgId, requisitionId, excludeJobId);
  return clash ? { available: false as const, message: requisitionTakenMessage(clash.title) } : { available: true as const };
}

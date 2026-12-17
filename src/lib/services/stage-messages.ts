import type { StageMessageKind } from "@prisma/client";
import { db } from "../db";
import { AppError } from "../errors";
import { requireOrg, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { activity } from "../audit";
import { saveUpload } from "../storage";
import { ATTACH_REQUIRED, STAGE_MESSAGES, messageConfig, stageMessageFields, type StageTemplate } from "../stage-messages";

/** Every stage message the company sends: its saved template, or the built-in wording. */
export async function getStageTemplates(orgId: string): Promise<Record<StageMessageKind, StageTemplate>> {
  const saved = await db.stageMessageTemplate.findMany({ where: { orgId } });
  return Object.fromEntries(STAGE_MESSAGES.map((m) => {
    const t = saved.find((x) => x.kind === m.kind);
    return [m.kind, t
      ? { kind: m.kind, body: t.body, linkUrl: t.linkUrl, linkLabel: t.linkLabel, document: t.document, saved: true, updatedAt: t.updatedAt }
      : { kind: m.kind, body: m.body, linkUrl: null, linkLabel: m.attach ? m.linkLabel : null, document: null, saved: false, updatedAt: null }];
  })) as Record<StageMessageKind, StageTemplate>;
}

export async function listStageTemplates(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  return getStageTemplates(orgId);
}

/**
 * Saves a stage message. Shortlisted, Selected, Hired and Rejected keep only the message; the others
 * need a link or a document. A new document replaces the old one (messages already sent keep theirs).
 */
export async function saveStageTemplate(
  actor: Actor | null,
  kind: StageMessageKind,
  input: { body: string; linkUrl?: string; linkLabel?: string; removeDocument?: boolean; file?: File | null },
) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const cfg = messageConfig(kind);
  if (!cfg) throw new AppError("Unknown message");
  const v = stageMessageFields.parse(input);
  const existing = await db.stageMessageTemplate.findUnique({ where: { orgId_kind: { orgId, kind } } });
  const file = input.file && typeof input.file !== "string" && input.file.size > 0 ? input.file : null;

  let document = existing?.document ?? null;
  let linkUrl: string | null = null;
  let linkLabel: string | null = null;
  if (cfg.attach) {
    if (input.removeDocument) document = null;
    linkUrl = v.linkUrl || null;
    linkLabel = linkUrl ? v.linkLabel || cfg.linkLabel : null;
    if (!linkUrl && !document && !file) throw new AppError(ATTACH_REQUIRED);
    if (file) {
      const f = await saveUpload(file, "document", `templates/${orgId}`);
      document = { name: f.name.slice(0, 120), key: f.key, mimeType: f.contentType, size: f.size };
    }
  } else document = null;

  const data = { body: v.body, linkUrl, linkLabel, document, updatedById: actor!.id };
  await db.stageMessageTemplate.upsert({ where: { orgId_kind: { orgId, kind } }, create: { orgId, kind, ...data }, update: data });
  await activity({ orgId, actorId: actor!.id, entityType: "Organization", entityId: orgId, action: "org.stage_message_saved", summary: `${cfg.title} message template saved` });
}

/** Back to the built-in wording. */
export async function resetStageTemplate(actor: Actor | null, kind: StageMessageKind) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  await db.stageMessageTemplate.deleteMany({ where: { orgId, kind } });
  await activity({ orgId, actorId: actor!.id, entityType: "Organization", entityId: orgId, action: "org.stage_message_reset", summary: `${messageConfig(kind).title} message template reset to the default` });
}

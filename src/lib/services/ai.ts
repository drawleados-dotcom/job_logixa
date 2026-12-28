import { db } from "../db";
import { env } from "../env";
import { audit } from "../audit";
import { AppError } from "../errors";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { getSetting } from "./settings";

/** Students can use the features that call Claude: there is an API key and the admin hasn't switched them off. */
export const aiResumeToolsOn = async () => !!env.anthropicApiKey && (await getSetting("aiResumeTools"));

export const AI_USES = { review: "ai.resume_review", skills: "ai.resume_skills", wording: "ai.wording" } as const;

/** Runs a call to Claude and records in the audit log that it was made and whether it worked (never the resume). */
export async function recordAi<T>(use: keyof typeof AI_USES, actorId: string | null, call: () => Promise<T>): Promise<T> {
  if (!(await aiResumeToolsOn())) throw new AppError("This AI feature isn't switched on");
  const log = (ok: boolean, error?: string) => audit({ actorId, action: ok ? AI_USES[use] : `${AI_USES[use]}_failed`, entityType: "AI", meta: error ? { error: error.slice(0, 200) } : undefined });
  try {
    const out = await call();
    await log(true);
    return out;
  } catch (e) {
    await log(false, e instanceof Error ? e.message : "Unknown error").catch(() => undefined);
    throw e;
  }
}

/** Calls and failures since `since`. */
export async function aiUsage(actor: Actor | null, since: Date) {
  requireAdmin(actor);
  const rows = await db.auditLog.groupBy({ by: ["action"], where: { entityType: "AI", createdAt: { gte: since } }, _count: true });
  const total = (failed: boolean) => rows.filter((r) => r.action.endsWith("_failed") === failed).reduce((n, r) => n + r._count, 0);
  return { calls: total(false) + total(true), failures: total(true) };
}

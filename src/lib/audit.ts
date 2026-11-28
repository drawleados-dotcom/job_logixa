import type { Prisma } from "@prisma/client";
import { db, type Tx } from "./db";

/** Immutable security/administrative audit trail. */
export async function audit(
  entry: { actorId?: string | null; orgId?: string | null; action: string; entityType: string; entityId?: string | null; meta?: Prisma.InputJsonValue; ip?: string | null },
  tx: Tx = db,
) {
  await tx.auditLog.create({ data: { ...entry, meta: entry.meta ?? undefined } });
}

/** Business activity feed used for dashboards and candidate timelines. */
export async function activity(
  entry: { orgId?: string | null; actorId?: string | null; subjectUserId?: string | null; entityType: string; entityId: string; action: string; summary: string; meta?: Prisma.InputJsonValue },
  tx: Tx = db,
) {
  await tx.activity.create({ data: { ...entry, meta: entry.meta ?? undefined } });
}

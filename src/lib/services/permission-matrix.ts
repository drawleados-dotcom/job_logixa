import { db } from "../db";
import { AppError } from "../errors";
import { audit } from "../audit";
import { requireSuperAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { cleanGrants, isDefaultGrants, MATRIX, withEdits, type Grants } from "../permissions";

/** Super Admin edits to the Roles & permissions matrix, by capability key, kept in one SystemSetting row. */
const KEY = "permissionMatrix";

async function readEdits(): Promise<Record<string, Grants>> {
  const row = await db.systemSetting.findUnique({ where: { key: KEY } });
  const value = row?.value;
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, Grants>) : {};
}

export async function getPermissionMatrix() {
  return withEdits(await readEdits());
}

/** Saves one card of the matrix. Saving the built-in grants again clears the edit. */
export async function savePermissionGrants(actor: Actor | null, capabilityKey: string, input: unknown) {
  const admin = requireSuperAdmin(actor);
  const cap = MATRIX.find((c) => c.key === capabilityKey);
  if (!cap) throw new AppError("Unknown permission area");
  const grants = cleanGrants(input);
  const edits = await readEdits();
  const before = edits[capabilityKey] ?? cap.grants;
  if (isDefaultGrants(capabilityKey, grants)) delete edits[capabilityKey];
  else edits[capabilityKey] = grants;
  await db.systemSetting.upsert({ where: { key: KEY }, update: { value: edits as never }, create: { key: KEY, value: edits as never } });
  await audit({ actorId: admin.id, action: "permissions.updated", entityType: "SystemSetting", entityId: `${KEY}.${capabilityKey}`, meta: { area: cap.label, before, after: grants } as never });
}

/** Puts one card back to the built-in grants. */
export async function resetPermissionGrants(actor: Actor | null, capabilityKey: string) {
  const cap = MATRIX.find((c) => c.key === capabilityKey);
  if (!cap) throw new AppError("Unknown permission area");
  await savePermissionGrants(actor, capabilityKey, cap.grants);
}

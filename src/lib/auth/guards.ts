import type { OrgMemberRole, OrgType } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "../errors";
import type { Actor } from "./actor";

export function requireActor(actor: Actor | null | undefined): Actor {
  if (!actor) throw new UnauthorizedError();
  if (actor.status === "SUSPENDED") throw new ForbiddenError("Your account is suspended");
  return actor;
}

export function requireStudent(actor: Actor | null | undefined) {
  const a = requireActor(actor);
  if (a.role !== "STUDENT" || !a.studentId) throw new ForbiddenError("Student account required");
  return { actor: a, studentId: a.studentId };
}

export function requireAdmin(actor: Actor | null | undefined) {
  const a = requireActor(actor);
  if (a.role !== "SUPER_ADMIN") throw new ForbiddenError("Super Admin access required");
  return a;
}

/**
 * Org-scoped authorization: the actor must belong to an org of the given type, the org
 * must not be suspended/rejected, and (optionally) the actor's member role must be allowed.
 * `verified: true` additionally requires the org to be verified by a Super Admin.
 */
export function requireOrg(
  actor: Actor | null | undefined,
  type: OrgType,
  opts: { roles?: OrgMemberRole[]; verified?: boolean } = {},
) {
  const a = requireActor(actor);
  if (!a.org || a.org.type !== type || !a.memberRole) throw new ForbiddenError(`${type === "COMPANY" ? "Company" : "College"} account required`);
  if (a.org.status === "SUSPENDED") throw new ForbiddenError("Your organization is suspended. Contact support.");
  if (a.org.status === "REJECTED") throw new ForbiddenError("Your organization's verification was rejected. Contact support.");
  if (opts.verified && a.org.status !== "VERIFIED") throw new ForbiddenError("Your organization must be verified by JOB OS before you can do this");
  if (opts.roles && !opts.roles.includes(a.memberRole)) throw new ForbiddenError();
  return { actor: a, orgId: a.org.id, memberRole: a.memberRole };
}

export const ORG_ADMIN_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN"];
export const RECRUITER_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "RECRUITER"];
export const PLACEMENT_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "PLACEMENT_OFFICER"];

import type { OrgMemberRole, OrgType } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "../errors";
import type { Actor } from "./actor";
import { isAdminRole, ORG_ADMIN_ROLES, RECRUITER_ROLES, HR_APPROVER_ROLES, PLACEMENT_ROLES, EVALUATOR_ROLES, COLLEGE_STAFF_ROLES } from "../permissions";

export { ORG_ADMIN_ROLES, RECRUITER_ROLES, HR_APPROVER_ROLES, PLACEMENT_ROLES, EVALUATOR_ROLES, COLLEGE_STAFF_ROLES };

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

/** Platform operations (approvals, moderation, support): Super Admin or Platform Admin. */
export function requireAdmin(actor: Actor | null | undefined) {
  const a = requireActor(actor);
  if (!isAdminRole(a.role)) throw new ForbiddenError("Admin access required");
  return a;
}

/** Platform configuration, billing, admin roles and audited overrides: Super Admin only. */
export function requireSuperAdmin(actor: Actor | null | undefined) {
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
  if (opts.verified && a.org.status !== "VERIFIED") throw new ForbiddenError("Your organization must be verified by Talentsphere before you can do this");
  if (opts.roles && !opts.roles.includes(a.memberRole)) throw new ForbiddenError();
  return { actor: a, orgId: a.org.id, memberRole: a.memberRole };
}


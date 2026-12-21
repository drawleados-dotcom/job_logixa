import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { getSetting } from "./settings";

/**
 * An owner who signed up but hasn't finished onboarding. An imported organization's owner who hasn't
 * accepted the invitation yet doesn't count: an admin entered those details and can approve them.
 */
const OWNER_ONBOARDING: Prisma.OrgMemberWhereInput = { role: "OWNER", user: { status: { not: "INVITED" }, OR: [{ onboardedAt: null }, { onboardedAt: { isSet: false } }] } };

/** Companies and colleges an admin has to decide on: they are sent for approval once onboarding is complete. */
export const awaitingApprovalWhere: Prisma.OrganizationWhereInput = { status: "PENDING", members: { none: OWNER_ONBOARDING } };
/** Signed up, but still filling in the onboarding form. */
export const onboardingWhere: Prisma.OrganizationWhereInput = { status: "PENDING", members: { some: OWNER_ONBOARDING } };

/** Sent for approval before `cutoff`: from when onboarding was completed, or when an admin imported it. */
export const approvalLateWhere = (cutoff: Date): Prisma.OrganizationWhereInput => ({
  AND: [awaitingApprovalWhere, { createdAt: { lt: cutoff } }, { members: { none: { role: "OWNER", user: { onboardedAt: { gte: cutoff } } } } }],
});

/** Which of these organizations are still onboarding. */
export async function onboardingIds(ids: string[]) {
  const rows = ids.length ? await db.organization.findMany({ where: { AND: [{ id: { in: ids } }, onboardingWhere] }, select: { id: true } }) : [];
  return new Set(rows.map((r) => r.id));
}

/** Whether an employer's new jobs wait for an admin: its own setting (All employers), or the platform's where it has none. */
export async function jobApprovalRequired(orgId: string) {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { jobApproval: true } });
  return org?.jobApproval ?? getSetting("requireJobApproval");
}

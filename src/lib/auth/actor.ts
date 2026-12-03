import type { OrgMemberRole, OrgStatus, OrgType, UserRole, UserStatus } from "@prisma/client";
import { db } from "../db";

export type Actor = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  avatarKey: string | null;
  emailVerified: boolean;
  onboarded: boolean;
  phone: string | null;
  phoneVerified: boolean;
  mfaEnabled: boolean;
  /** False for accounts that sign in only with Google / Microsoft (or Supabase). */
  hasPassword: boolean;
  studentId?: string;
  org?: { id: string; type: OrgType; status: OrgStatus; name: string; slug: string; logoKey: string | null };
  memberRole?: OrgMemberRole;
};

export async function loadActor(userId: string): Promise<Actor | null> {
  const u = await db.user.findUnique({
    where: { id: userId },
    include: {
      studentProfile: { select: { id: true } },
      memberships: { include: { org: { select: { id: true, type: true, status: true, name: true, slug: true, logoKey: true } } }, take: 1, orderBy: { createdAt: "asc" } },
    },
  });
  if (!u) return null;
  const m = u.memberships[0];
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    status: u.status,
    avatarKey: u.avatarKey,
    emailVerified: !!u.emailVerifiedAt,
    onboarded: !!u.onboardedAt || u.role === "STUDENT", // students skip /onboarding and fill their profile instead
    phone: u.phone,
    phoneVerified: !!u.phoneVerifiedAt,
    mfaEnabled: !!u.mfaEnabledAt,
    hasPassword: !!u.passwordHash,
    studentId: u.studentProfile?.id,
    org: m?.org,
    memberRole: m?.role,
  };
}

export const PORTAL_HOME: Record<UserRole, string> = {
  SUPER_ADMIN: "/admin",
  PLATFORM_ADMIN: "/admin",
  STUDENT: "/student",
  COMPANY: "/company",
  COLLEGE: "/college",
};

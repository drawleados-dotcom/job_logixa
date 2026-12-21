import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { NotFoundError, AppError } from "../errors";
import { audit } from "../audit";
import { notify } from "../notify";
import { requireAdmin, requireOrg, requireStudent } from "../auth/guards";
import { confirmPassword } from "../auth/confirm-password";
import { PLACEMENT_ROLES } from "../permissions";
import { PORTAL_HOME, type Actor } from "../auth/actor";

import { announcementSchema, type AnnouncementInput } from "../validation/placement";

export type { AnnouncementInput };

function audienceWhere(collegeId: string, a: { departmentIds: string[]; graduationYears: number[] }): Prisma.StudentProfileWhereInput {
  return {
    collegeId, collegeLinkStatus: "VERIFIED", user: { status: "ACTIVE" },
    ...(a.departmentIds.length ? { departmentId: { in: a.departmentIds } } : {}),
    ...(a.graduationYears.length ? { graduationYear: { in: a.graduationYears } } : {}),
  };
}

export async function createCollegeAnnouncement(actor: Actor | null, input: AnnouncementInput) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  const v = announcementSchema.parse(input);
  if (v.departmentIds.length && (await db.department.count({ where: { orgId, id: { in: v.departmentIds } } })) !== v.departmentIds.length) throw new AppError("Invalid department selection");
  const a = await db.announcement.create({ data: { orgId, title: v.title, body: v.body, departmentIds: v.departmentIds, graduationYears: v.graduationYears, createdById: actor!.id } });
  const students = await db.studentProfile.findMany({ where: audienceWhere(orgId, v), select: { userId: true } });
  if (v.notify) await notify({ userIds: students.map((s) => s.userId), type: "announcement", title: `${actor!.org!.name}: ${v.title}`, body: v.body.slice(0, 300), link: "/student/drives", email: false });
  await audit({ actorId: actor!.id, orgId, action: "announcement.created", entityType: "Announcement", entityId: a.id, meta: { audience: students.length } });
  return { id: a.id, audience: students.length };
}

export async function createPlatformAnnouncement(actor: Actor | null, input: AnnouncementInput) {
  const admin = requireAdmin(actor);
  const v = announcementSchema.parse(input);
  const a = await db.announcement.create({ data: { orgId: null, audience: v.audience, title: v.title, body: v.body, createdById: admin.id } });
  // Everyone reads it in their notifications; students also in Recent Activity on the dashboard.
  for (const role of v.audience === "ALL" ? (["STUDENT", "COMPANY", "COLLEGE"] as const) : [v.audience]) {
    const users = await db.user.findMany({ where: { role, status: "ACTIVE" }, select: { id: true } });
    await notify({ userIds: users.map((u) => u.id), type: "announcement", title: v.title, body: v.body.slice(0, 300), link: PORTAL_HOME[role], email: false });
  }
  await audit({ actorId: admin.id, action: "announcement.platform_created", entityType: "Announcement", entityId: a.id, meta: { audience: v.audience } });
  return { id: a.id };
}

/** `password`: for a platform announcement, the admin's own. */
export async function deleteAnnouncement(actor: Actor | null, id: string, password?: string) {
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a) throw new NotFoundError("Announcement");
  if (a.orgId) requireOrg(actor, "COLLEGE", { roles: PLACEMENT_ROLES });
  else await confirmPassword(requireAdmin(actor), password);
  if (a.orgId && a.orgId !== actor!.org?.id) throw new NotFoundError("Announcement");
  await db.announcement.delete({ where: { id } });
}

export async function listCollegeAnnouncements(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  return db.announcement.findMany({ where: { orgId }, orderBy: { createdAt: "desc" }, take: 100 });
}

/** Announcements a student sees on Placement Drives: their verified college's, for their department and batch. */
export async function studentAnnouncements(actor: Actor | null, take = 5) {
  const { studentId } = requireStudent(actor);
  const s = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { collegeId: true, collegeLinkStatus: true, departmentId: true, graduationYear: true } });
  if (!s.collegeId || s.collegeLinkStatus !== "VERIFIED") return [];
  return db.announcement.findMany({
    where: {
      orgId: s.collegeId,
      AND: [
        { OR: [{ departmentIds: { isEmpty: true } }, ...(s.departmentId ? [{ departmentIds: { has: s.departmentId } }] : [])] },
        { OR: [{ graduationYears: { isEmpty: true } }, ...(s.graduationYear ? [{ graduationYears: { has: s.graduationYear } }] : [])] },
      ],
    },
    orderBy: { createdAt: "desc" }, take, include: { org: { select: { name: true } } },
  });
}

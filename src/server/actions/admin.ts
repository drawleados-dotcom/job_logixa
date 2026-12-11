"use server";
import { revalidatePath } from "next/cache";
import type { ModerationStatus, OrgStatus, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";
import { run } from "@/lib/action";
import { getActor, requestMeta } from "@/lib/auth/current";
import * as admin from "@/lib/services/admin";
import * as platform from "@/lib/services/platform";
import { createPlatformAnnouncement, deleteAnnouncement } from "@/lib/services/announcements";
import { adminOverrideAcademics } from "@/lib/services/placements";
import type { AnnouncementInput } from "@/lib/validation/placement";

export async function orgStatusAction(orgId: string, status: OrgStatus, reason?: string) {
  return run(async () => { await admin.setOrgStatus(await getActor(), orgId, status, reason, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, `Organization ${status.toLowerCase()}`);
}
export async function userStatusAction(userId: string, status: UserStatus) {
  return run(async () => { await admin.setUserStatus(await getActor(), userId, status, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, status === "SUSPENDED" ? "User suspended" : "User reactivated");
}
/** Permanently deletes a student account; `confirmEmail` repeats the student's email. */
export async function deleteStudentAction(userId: string, confirmEmail: string) {
  return run(async () => { await admin.deleteStudentAccount(await getActor(), userId, confirmEmail, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, "Student account deleted");
}
/** Super Admin delete and bulk delete: organizations, user accounts, or org members' accounts. `confirm` must be DELETE. */
export async function bulkDeleteAction(kind: "org" | "user" | "member", ids: string[], confirm: string) {
  return run(async () => {
    const actor = await getActor();
    const ip = (await requestMeta()).ip;
    const r = kind === "org" ? await admin.deleteOrganizations(actor, ids, confirm, ip)
      : kind === "member" ? await admin.deleteOrgMembers(actor, ids, confirm, ip)
      : await admin.deleteUsers(actor, ids, confirm, ip);
    revalidatePath("/admin", "layout");
    return r;
  });
}
export async function adminMemberRoleAction(memberId: string, role: string) {
  return run(async () => { await admin.setMemberRoleAsAdmin(await getActor(), memberId, role); revalidatePath("/admin/recruiters"); return true; }, "Role updated");
}
export async function moderateJobAction(jobId: string, status: ModerationStatus, note?: string) {
  return run(async () => { await admin.moderateJob(await getActor(), jobId, status, note); revalidatePath("/admin/jobs"); return true; }, "Moderation updated");
}
export async function reviewJobAction(jobId: string, approve: boolean, note?: string) {
  return run(async () => { await admin.reviewJob(await getActor(), jobId, approve, note, (await requestMeta()).ip); revalidatePath("/admin/jobs"); revalidatePath("/admin"); return true; }, approve ? "Job approved and published" : "Job sent back to the employer");
}
export async function subscriptionAction(orgId: string, values: any) {
  return run(async () => { await admin.updateSubscription(await getActor(), orgId, values); revalidatePath("/admin/subscriptions"); return true; }, "Subscription updated");
}
export async function ticketAction(ticketId: string, values: { status?: TicketStatus; priority?: TicketPriority }) {
  return run(async () => { await admin.updateTicket(await getActor(), ticketId, values); revalidatePath("/admin/tickets"); return true; }, "Ticket updated");
}
export async function settingAction(key: string, value: unknown) {
  return run(async () => { await admin.updateSetting(await getActor(), key, value); revalidatePath("/admin/settings"); return true; }, "Setting saved");
}

export async function invitePlatformAdminAction(values: { name: string; email: string }) {
  return run(async () => { const r = await platform.invitePlatformAdmin(await getActor(), values, (await requestMeta()).ip); revalidatePath("/admin/admins"); const { showUnsentVerification } = await import("@/lib/auth/service"); return { url: showUnsentVerification() ? r.url : null }; }, "Invitation sent");
}
export async function saveContentAction(id: string | null, values: platform.ContentInput) {
  return run(async () => { await platform.upsertContent(await getActor(), id, values); revalidatePath("/admin/content"); revalidatePath("/", "layout"); return true; }, "Content saved");
}
export async function deleteContentAction(id: string) {
  return run(async () => { await platform.deleteContent(await getActor(), id); revalidatePath("/admin/content"); revalidatePath("/", "layout"); return true; }, "Content deleted");
}
export async function contactHandledAction(id: string, handled: boolean) {
  return run(async () => { await platform.setContactHandled(await getActor(), id, handled); revalidatePath("/admin/messages"); return true; }, handled ? "Marked as handled" : "Reopened");
}
export async function platformAnnouncementAction(values: AnnouncementInput) {
  return run(async () => { await createPlatformAnnouncement(await getActor(), values); revalidatePath("/admin/content"); return true; }, "Announcement published to all students");
}
export async function deletePlatformAnnouncementAction(id: string) {
  return run(async () => { await deleteAnnouncement(await getActor(), id); revalidatePath("/admin/content"); return true; }, "Announcement deleted");
}
export async function overrideAcademicsAction(studentId: string, verified: boolean, reason: string) {
  return run(async () => { await adminOverrideAcademics(await getActor(), studentId, verified, reason, (await requestMeta()).ip); revalidatePath("/admin/students"); return true; }, "Override recorded in the audit log");
}
export async function runRetentionAction() {
  return run(async () => { const { requireSuperAdmin } = await import("@/lib/auth/guards"); requireSuperAdmin(await getActor()); const r = await platform.runRetention(); return { ...r, message: `Removed ${r.sessions + r.tokens + r.notifications + r.outbox + r.contactMessages} expired records` }; });
}

"use server";
import { revalidatePath } from "next/cache";
import type { ModerationStatus, OrgStatus, OrgType, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";
import { run } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { fetchGoogleSheetRows, parseSpreadsheetFile } from "@/lib/spreadsheet";
import { importOrganizations } from "@/lib/services/org-import";
import { getActor, requestMeta } from "@/lib/auth/current";
import * as admin from "@/lib/services/admin";
import * as platform from "@/lib/services/platform";
import { createPlatformAnnouncement, deleteAnnouncement } from "@/lib/services/announcements";
import { adminOverrideAcademics } from "@/lib/services/placements";
import { decideInstitutionName, type InstitutionDecision } from "@/lib/services/institutions";
import { resetPermissionGrants, savePermissionGrants } from "@/lib/services/permission-matrix";
import type { AnnouncementInput } from "@/lib/validation/placement";

/** Approve, replace or reject a college or university name students typed. */
export async function institutionDecisionAction(id: string, decision: InstitutionDecision) {
  const verb = { approve: "Approved", replace: "Replaced", reject: "Rejected" }[decision.action];
  return run(async () => { const r = await decideInstitutionName(await getActor(), id, decision, (await requestMeta()).ip); revalidatePath("/admin/institutions"); return r; }, verb);
}

export async function orgStatusAction(orgId: string, status: OrgStatus, reason?: string) {
  const r = await run(async () => { const done = await admin.setOrgStatus(await getActor(), orgId, status, reason, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return done; }, `Organization ${status.toLowerCase()}`);
  return r.ok && r.data === "first" ? { ...r, message: "First approval saved. Another admin has to approve it too." } : r;
}
export async function jobApprovalAction(orgId: string, required: boolean) {
  return run(async () => { await admin.setJobApproval(await getActor(), orgId, required === true, (await requestMeta()).ip); revalidatePath("/admin", "layout"); revalidatePath("/company", "layout"); return true; }, required ? "New jobs from this employer now need approval" : "This employer can now post jobs without approval");
}
/** Emails a new-password link and signs the user out everywhere. */
export async function resetAccessAction(userId: string) {
  return run(async () => { await admin.resetUserAccess(await getActor(), userId, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, "Signed out everywhere, and a new-password link was emailed");
}
export async function archiveExpiredJobsAction() {
  const r = await run(async () => { const n = await admin.archiveExpiredJobs(await getActor(), (await requestMeta()).ip); revalidatePath("/admin", "layout"); return n; });
  return r.ok ? { ...r, message: r.data === 1 ? "1 expired listing archived" : `${r.data} expired listings archived` } : r;
}
/**
 * Super Admin bulk import of companies or colleges. FormData: type (COMPANY | COLLEGE), source (file | sheet),
 * file (.csv / .xlsx) or sheetUrl (a Google Sheets link), status (VERIFIED | PENDING), sendInvites (on).
 */
export async function importOrganizationsAction(fd: FormData) {
  return run(async () => {
    const type = fd.get("type") as OrgType;
    if (type !== "COMPANY" && type !== "COLLEGE") throw new AppError("Choose companies or colleges");
    let rows;
    if (fd.get("source") === "sheet") {
      const link = String(fd.get("sheetUrl") ?? "").trim();
      if (!link) throw new AppError("Paste the Google Sheets link");
      rows = await fetchGoogleSheetRows(link);
    } else {
      const file = fd.get("file") as File | null;
      if (!file || typeof file === "string" || !file.size) throw new AppError("Choose a .csv or .xlsx file");
      if (file.size > 5 * 1024 * 1024) throw new AppError("File too large (max 5 MB)");
      rows = await parseSpreadsheetFile(Buffer.from(await file.arrayBuffer()), file.name);
    }
    const r = await importOrganizations(await getActor(), type, rows, {
      status: fd.get("status") === "PENDING" ? "PENDING" : "VERIFIED",
      sendInvites: fd.get("sendInvites") === "on",
      ip: (await requestMeta()).ip,
    });
    revalidatePath("/admin", "layout");
    return r;
  });
}
export async function userStatusAction(userId: string, status: UserStatus) {
  return run(async () => { await admin.setUserStatus(await getActor(), userId, status, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, status === "SUSPENDED" ? "User suspended" : "User reactivated");
}
/** Permanently deletes a student account. Every delete here takes the admin's own password. */
export async function deleteStudentAction(userId: string, password: string) {
  return run(async () => { await admin.deleteStudentAccount(await getActor(), userId, password, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, "Student account deleted");
}
/** Super Admin delete and bulk delete: organizations, user accounts, or org members' accounts. */
export async function bulkDeleteAction(kind: "org" | "user" | "member", ids: string[], password: string) {
  return run(async () => {
    const actor = await getActor();
    const ip = (await requestMeta()).ip;
    const r = kind === "org" ? await admin.deleteOrganizations(actor, ids, password, ip)
      : kind === "member" ? await admin.deleteOrgMembers(actor, ids, password, ip)
      : await admin.deleteUsers(actor, ids, password, ip);
    revalidatePath("/admin", "layout");
    return r;
  });
}
export async function adminMemberRoleAction(memberId: string, role: string) {
  return run(async () => { await admin.setMemberRoleAsAdmin(await getActor(), memberId, role); revalidatePath("/admin/recruiters"); return true; }, "Role updated");
}
export async function moderateJobAction(jobId: string, status: ModerationStatus, note?: string) {
  return run(async () => { await admin.moderateJob(await getActor(), jobId, status, note); revalidatePath("/admin", "layout"); return true; }, "Moderation updated");
}
export async function reviewJobAction(jobId: string, approve: boolean, note?: string) {
  return run(async () => { await admin.reviewJob(await getActor(), jobId, approve, note, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, approve ? "Job approved and published" : "Job sent back to the employer");
}
export async function subscriptionAction(orgId: string, values: any) {
  return run(async () => { await admin.updateSubscription(await getActor(), orgId, values); revalidatePath("/admin", "layout"); return true; }, "Subscription updated");
}
export async function ticketAction(ticketId: string, values: { status?: TicketStatus; priority?: TicketPriority; ownerId?: string | null }) {
  return run(async () => { await admin.updateTicket(await getActor(), ticketId, values); revalidatePath("/admin", "layout"); return true; }, "Ticket updated");
}
export async function settingAction(key: string, value: unknown) {
  return run(async () => { await admin.updateSetting(await getActor(), key, value); revalidatePath("/admin", "layout"); return true; }, "Setting saved");
}

export async function savePermissionsAction(capabilityKey: string, grants: unknown) {
  return run(async () => { await savePermissionGrants(await getActor(), capabilityKey, grants); revalidatePath("/admin/permissions"); return true; }, "Permissions saved");
}
export async function resetPermissionsAction(capabilityKey: string) {
  return run(async () => { await resetPermissionGrants(await getActor(), capabilityKey); revalidatePath("/admin/permissions"); return true; }, "Permissions reset to default");
}

export async function invitePlatformAdminAction(values: { name: string; email: string }) {
  return run(async () => { const r = await platform.invitePlatformAdmin(await getActor(), values, (await requestMeta()).ip); revalidatePath("/admin/admins"); const { showUnsentVerification } = await import("@/lib/auth/service"); return { url: showUnsentVerification() ? r.url : null }; }, "Invitation sent");
}
export async function saveContentAction(id: string | null, values: platform.ContentInput) {
  return run(async () => { await platform.upsertContent(await getActor(), id, values); revalidatePath("/", "layout"); return true; }, "Content saved");
}
export async function deleteContentAction(id: string, password: string) {
  return run(async () => { await platform.deleteContent(await getActor(), id, password); revalidatePath("/", "layout"); return true; }, "Content deleted");
}
export async function contactHandledAction(id: string, handled: boolean) {
  return run(async () => { await platform.setContactHandled(await getActor(), id, handled); revalidatePath("/admin", "layout"); return true; }, handled ? "Marked as handled" : "Reopened");
}
export async function platformAnnouncementAction(values: AnnouncementInput) {
  return run(async () => { await createPlatformAnnouncement(await getActor(), values); revalidatePath("/admin", "layout"); return true; }, "Announcement published");
}
export async function deletePlatformAnnouncementAction(id: string, password: string) {
  return run(async () => { await deleteAnnouncement(await getActor(), id, password); revalidatePath("/admin", "layout"); return true; }, "Announcement deleted");
}
export async function overrideAcademicsAction(studentId: string, verified: boolean, reason: string) {
  return run(async () => { await adminOverrideAcademics(await getActor(), studentId, verified, reason, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, "Override recorded in the audit log");
}

"use server";
import { revalidatePath } from "next/cache";
import type { ModerationStatus, OrgStatus, TicketPriority, TicketStatus, UserStatus } from "@prisma/client";
import { run } from "@/lib/action";
import { getActor, requestMeta } from "@/lib/auth/current";
import * as admin from "@/lib/services/admin";

export async function orgStatusAction(orgId: string, status: OrgStatus, reason?: string) {
  return run(async () => { await admin.setOrgStatus(await getActor(), orgId, status, reason, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, `Organization ${status.toLowerCase()}`);
}
export async function userStatusAction(userId: string, status: UserStatus) {
  return run(async () => { await admin.setUserStatus(await getActor(), userId, status, (await requestMeta()).ip); revalidatePath("/admin", "layout"); return true; }, status === "SUSPENDED" ? "User suspended" : "User reactivated");
}
export async function adminMemberRoleAction(memberId: string, role: string) {
  return run(async () => { await admin.setMemberRoleAsAdmin(await getActor(), memberId, role); revalidatePath("/admin/recruiters"); return true; }, "Role updated");
}
export async function moderateJobAction(jobId: string, status: ModerationStatus, note?: string) {
  return run(async () => { await admin.moderateJob(await getActor(), jobId, status, note); revalidatePath("/admin/jobs"); return true; }, "Moderation updated");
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

"use server";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import { saveUpload } from "@/lib/storage";
import * as org from "@/lib/services/org";
import type { CollegeOnboardingInput, CollegeProfileInput, CompanyOnboardingInput, CompanyProfileInput, HrContactInput, PlacementContactInput } from "@/lib/validation/org";

const base = async () => {
  const a = await getActor();
  return a?.org?.type === "COLLEGE" ? "/college" : "/company";
};

export async function saveCompanyProfileAction(values: CompanyProfileInput | CompanyOnboardingInput, onboarding = false) {
  return run(async () => {
    await org.updateCompanyProfile(await getActor(), values, { completeOnboarding: onboarding });
    revalidatePath("/company", "layout");
    return { redirectTo: onboarding ? "/company" : null };
  }, onboarding ? "Welcome to Talentsphere!" : "Company profile saved");
}

export async function saveCollegeProfileAction(values: CollegeProfileInput | CollegeOnboardingInput, onboarding = false) {
  return run(async () => {
    await org.updateCollegeProfile(await getActor(), values, { completeOnboarding: onboarding });
    revalidatePath("/college", "layout");
    return { redirectTo: onboarding ? "/college" : null };
  }, onboarding ? "Welcome to Talentsphere!" : "Institution profile saved");
}

/** The HR contact or placement officer, from the popup shown after approval. */
export async function saveContactAction(values: HrContactInput | PlacementContactInput) {
  return run(async () => {
    await org.saveContact(await getActor(), values);
    revalidatePath(await base(), "layout");
    return true;
  }, "Contact saved");
}

export async function uploadOrgLogoAction(fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "image", `logos/${actor?.org?.id}`);
    await org.setOrgLogo(actor, f.key);
    revalidatePath(await base(), "layout");
    return true;
  }, "Logo updated");
}

export async function uploadOrgDocumentAction(fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `org-docs/${actor?.org?.id}`);
    await org.addOrgDocument(actor, f);
    revalidatePath(`${await base()}/profile`);
    return true;
  }, "Document uploaded");
}

export async function deleteOrgDocumentAction(id: string) {
  return run(async () => { await org.deleteOrgDocument(await getActor(), id); revalidatePath(`${await base()}/profile`); return true; }, "Document deleted");
}

export async function inviteMemberAction(values: { email: string; role: string }) {
  return run(async () => {
    const r = await org.inviteMember(await getActor(), values);
    revalidatePath(`${await base()}/team`);
    return { url: process.env.SMTP_HOST ? null : r.url };
  }, "Invitation sent");
}
export async function revokeInviteAction(id: string) {
  return run(async () => { await org.revokeInvite(await getActor(), id); revalidatePath(`${await base()}/team`); return true; }, "Invitation revoked");
}
export async function changeMemberRoleAction(memberId: string, role: string) {
  return run(async () => { await org.changeMemberRole(await getActor(), { memberId, role }); revalidatePath(`${await base()}/team`); return true; }, "Role updated");
}
export async function removeMemberAction(memberId: string) {
  return run(async () => { await org.removeMember(await getActor(), memberId); revalidatePath(`${await base()}/team`); return true; }, "Member removed");
}

export async function createTicketAction(values: { subject: string; body: string; priority?: string; category?: string }) {
  return run(async () => { await org.createTicket(await getActor(), values); revalidatePath("/", "layout"); return true; }, "Ticket submitted — our team will reply here.");
}
export async function replyTicketAction(ticketId: string, body: string) {
  return run(async () => { await org.replyTicket(await getActor(), ticketId, body); revalidatePath("/", "layout"); return true; }, "Reply sent");
}

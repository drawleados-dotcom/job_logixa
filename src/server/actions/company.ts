"use server";
import { revalidatePath } from "next/cache";
import type { ApplicationStage, InterviewStatus, InternshipStatus } from "@prisma/client";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import { saveUpload } from "@/lib/storage";
import * as jobs from "@/lib/services/jobs";
import * as apps from "@/lib/services/applications";
import * as hiring from "@/lib/services/hiring";
import { respondToDriveInvite } from "@/lib/services/drives";
import { respondEventInvite } from "@/lib/services/events";
import { addInternshipUpdate, completeInternship, setInternshipCertificate, setInternshipStatus } from "@/lib/services/internships";
import type { JobInput } from "@/lib/validation/job";
import type { InterviewInput, OfferInput } from "@/lib/validation/hiring";

const rp = (...p: string[]) => p.forEach((x) => revalidatePath(x));

export async function createJobAction(values: JobInput, publish: boolean) {
  return run(async () => { const j = await jobs.createJob(await getActor(), values, { publish }); rp("/company/jobs", "/company"); return { id: j.id }; }, publish ? "Job published" : "Draft saved");
}
export async function updateJobAction(id: string, values: JobInput) {
  return run(async () => { const r = await jobs.updateJob(await getActor(), id, values); rp(`/company/jobs/${id}`, "/company/jobs"); return r; }, "Job updated");
}
export async function setJobStatusAction(id: string, status: "PUBLISHED" | "PAUSED" | "CLOSED") {
  return run(async () => { await jobs.setJobStatus(await getActor(), id, status); rp(`/company/jobs/${id}`, "/company/jobs", "/company"); return true; }, `Job ${status.toLowerCase()}`);
}
export async function duplicateJobAction(id: string) {
  return run(async () => { const j = await jobs.duplicateJob(await getActor(), id); rp("/company/jobs"); return { id: j.id }; }, "Job duplicated as draft");
}
export async function deleteJobAction(id: string) {
  return run(async () => { await jobs.deleteDraftJob(await getActor(), id); rp("/company/jobs"); return true; }, "Draft deleted");
}

export async function moveStageAction(id: string, stage: ApplicationStage, note?: string) {
  return run(async () => { await apps.moveStage(await getActor(), id, stage, note); rp("/company/candidates", `/company/candidates/${id}`, "/company"); return true; }, "Stage updated");
}
export async function bulkMoveAction(ids: string[], stage: ApplicationStage) {
  return run(async () => { const r = await apps.bulkMoveStage(await getActor(), ids, stage); rp("/company/candidates"); return r; });
}
export async function assignAction(id: string, userId: string | null) {
  return run(async () => { await apps.assignApplication(await getActor(), id, userId); rp(`/company/candidates/${id}`); return true; }, "Assignment updated");
}
export async function rateAction(id: string, rating: number | null) {
  return run(async () => { await apps.rateApplication(await getActor(), id, rating); rp(`/company/candidates/${id}`); return true; }, "Rating saved");
}
export async function tagsAction(id: string, tags: string[]) {
  return run(async () => { await apps.setApplicationTags(await getActor(), id, tags); rp(`/company/candidates/${id}`); return true; }, "Tags saved");
}
export async function addNoteAction(id: string, body: string) {
  return run(async () => { await apps.addCandidateNote(await getActor(), id, body); rp(`/company/candidates/${id}`); return true; }, "Note added");
}
export async function deleteNoteAction(noteId: string, appId: string) {
  return run(async () => { await apps.deleteCandidateNote(await getActor(), noteId); rp(`/company/candidates/${appId}`); return true; }, "Note deleted");
}

export async function scheduleInterviewAction(values: InterviewInput) {
  return run(async () => { await hiring.scheduleInterview(await getActor(), values); rp(`/company/candidates/${values.applicationId}`, "/company/interviews"); return true; }, "Interview scheduled & candidate notified");
}
export async function rescheduleInterviewAction(id: string, values: unknown, appId: string) {
  return run(async () => { await hiring.rescheduleInterview(await getActor(), id, values); rp(`/company/candidates/${appId}`, "/company/interviews"); return true; }, "Interview rescheduled");
}
export async function interviewStatusAction(id: string, status: Extract<InterviewStatus, "CANCELLED" | "COMPLETED" | "NO_SHOW">, appId: string) {
  return run(async () => { await hiring.setInterviewStatus(await getActor(), id, status); rp(`/company/candidates/${appId}`, "/company/interviews"); return true; }, "Interview updated");
}
export async function feedbackAction(id: string, values: unknown, appId: string) {
  return run(async () => { await hiring.submitFeedback(await getActor(), id, values); rp(`/company/candidates/${appId}`, "/company/interviews"); return true; }, "Feedback submitted");
}

export async function createOfferAction(values: OfferInput) {
  return run(async () => { await hiring.createOffer(await getActor(), values); rp(`/company/candidates/${values.applicationId}`, "/company/offers"); return true; }, "Offer drafted");
}
export async function uploadOfferLetterAction(offerId: string, appId: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `offers/${actor?.org?.id}`);
    await hiring.setOfferLetter(actor, offerId, f.key);
    rp(`/company/candidates/${appId}`, "/company/offers");
    return true;
  }, "Offer letter uploaded");
}
export async function sendOfferAction(offerId: string, appId: string) {
  return run(async () => { await hiring.sendOffer(await getActor(), offerId); rp(`/company/candidates/${appId}`, "/company/offers"); return true; }, "Offer sent to candidate");
}
export async function withdrawOfferAction(offerId: string, appId: string) {
  return run(async () => { await hiring.withdrawOffer(await getActor(), offerId); rp(`/company/candidates/${appId}`, "/company/offers"); return true; }, "Offer withdrawn");
}
export async function hireAction(appId: string) {
  return run(async () => { await hiring.hireCandidate(await getActor(), appId); rp(`/company/candidates/${appId}`, "/company/offers", "/company"); return true; }, "Candidate marked as hired 🎉");
}

export async function respondDriveAction(id: string, accept: boolean) {
  return run(async () => { await respondToDriveInvite(await getActor(), id, accept); rp("/company/drives"); return true; }, accept ? "Drive accepted" : "Drive declined");
}
export async function respondEventAction(id: string, accept: boolean) {
  return run(async () => { await respondEventInvite(await getActor(), id, accept); rp("/company/events"); return true; }, accept ? "Invitation accepted" : "Invitation declined");
}

export async function internshipStatusAction(id: string, status: InternshipStatus) {
  return run(async () => { await setInternshipStatus(await getActor(), id, status); rp("/company/internships", "/college/internships"); return true; }, "Internship updated");
}
export async function internshipUpdateAction(id: string, values: unknown) {
  return run(async () => { await addInternshipUpdate(await getActor(), id, values); rp("/company/internships", "/college/internships", "/student/internships"); return true; }, "Update posted");
}
export async function completeInternshipAction(id: string) {
  return run(async () => { await completeInternship(await getActor(), id); rp("/company/internships", "/college/internships"); return true; }, "Internship completed & certificate issued");
}
export async function uploadInternshipCertificateAction(id: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `certificates/internships`);
    await setInternshipCertificate(actor, id, f.key);
    rp("/company/internships", "/college/internships");
    return true;
  }, "Certificate uploaded");
}

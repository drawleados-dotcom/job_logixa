"use server";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import { saveUpload, storage } from "@/lib/storage";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import * as student from "@/lib/services/student";
import { getJobForStudent, toggleSaveJob } from "@/lib/services/jobs";
import { recordAi } from "@/lib/services/ai";
import { addAiResumeSkills, atsJobInput, checkUploadedResume, readResumeDetails, scoreResume } from "@/lib/services/resume-ats";
import { tidyWording } from "@/lib/ats/improve";
import type { WordingInput } from "@/lib/ats/ai-wording";
import { getSetting, requireFeatureOn } from "@/lib/services/settings";
import { setTargetRole } from "@/lib/services/career";
import { renewPlan, setPlanStatus } from "@/lib/services/career-plan";
import { applyToJob, withdrawApplication } from "@/lib/services/applications";
import { confirmInterview, requestInterviewReschedule, respondToOffer } from "@/lib/services/hiring";
import { registerForDrive, unregisterFromDrive } from "@/lib/services/drives";
import { registerForEvent, unregisterFromEvent } from "@/lib/services/events";
import { addInternshipUpdate } from "@/lib/services/internships";
import type { ApplyInput, ResumeBuilderInput, ResumeDetails, ResumeDownloadInput } from "@/lib/validation/student";

const rp = (p: string) => revalidatePath(p);

export async function studentOnboardingAction(values: unknown) {
  return run(async () => { await student.completeStudentOnboarding(await getActor(), values); return { redirectTo: "/student" }; }, "Welcome to Talentsphere!");
}
export async function updatePersonalAction(values: unknown) {
  return run(async () => { await student.updatePersonal(await getActor(), values); rp("/student/profile"); return true; }, "Personal details saved");
}
export async function updateAcademicAction(values: unknown) {
  return run(async () => { const r = await student.updateAcademic(await getActor(), values); rp("/student/profile"); return r; }, "Academic details saved");
}
export async function updatePreferencesAction(values: unknown) {
  return run(async () => { await student.updatePreferences(await getActor(), values); rp("/student/jobs"); rp("/student/profile"); return true; }, "Job preferences saved");
}
export async function setTargetRoleAction(role: string) {
  return run(async () => { await setTargetRole(await getActor(), role); rp("/student"); return true; }, "Target role changed");
}
export async function setPlanStatusAction(week: number, status: string) {
  return run(async () => { await setPlanStatus(await getActor(), week, status); rp("/student/career-health"); return true; }, "Plan updated");
}
export async function renewPlanAction() {
  return run(async () => { await renewPlan(await getActor()); rp("/student/career-health"); return true; }, "New plan ready");
}
export async function updatePrivacyAction(values: unknown) {
  return run(async () => { await student.updatePrivacy(await getActor(), values); rp("/student/settings"); return true; }, "Privacy settings saved");
}
export async function upsertSectionAction(kind: student.SectionKind, values: unknown) {
  return run(async () => { const id = await student.upsertSection(await getActor(), kind, values); rp("/student/profile"); rp("/student/portfolio"); return id; }, "Saved");
}
export async function deleteSectionAction(kind: student.SectionKind, id: string) {
  return run(async () => { await student.deleteSection(await getActor(), kind, id); rp("/student/profile"); rp("/student/portfolio"); return true; }, "Deleted");
}
/** The pages that show a student's projects. */
const projectPages = () => { rp("/student/resumes"); rp("/student/portfolio"); rp("/student/profile"); };

export async function saveProjectAction(values: unknown, draft: boolean) {
  return run(async () => { const id = await student.saveProject(await getActor(), values, draft === true); projectPages(); return id; });
}
export async function uploadProjectFileAction(projectId: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    await student.checkProjectFileRoom(actor, projectId);
    const file = fd.get("file") as File;
    const f = await saveUpload(file, /\.webp$/i.test(file?.name ?? "") ? "image" : "document", `projects/${actor!.studentId}`);
    await student.addProjectFile(actor, projectId, f);
    projectPages();
    return true;
  });
}
export async function removeProjectFileAction(projectId: string, key: string) {
  return run(async () => { await student.removeProjectFile(await getActor(), projectId, key); projectPages(); return true; }, "File removed");
}

/** Agreed to by the student each time: sends the given texts to Claude, or uses our own rules without `ai`. */
async function betterWording(input: WordingInput, ai: boolean) {
  const actor = await getActor();
  if (!actor?.studentId) throw new AppError("Student account required", 403);
  if (!ai) return Object.fromEntries(input.items.flatMap((x) => { const t = tidyWording(x.text); return t ? [[x.id, t]] : []; }));
  rateLimit(`wording-ai:${actor.id}`, 20, 60 * 60_000);
  const { improveWordingWithAi } = await import("@/lib/ats/ai-wording");
  return recordAi("wording", actor.id, () => improveWordingWithAi(input));
}
/** Add Project's "Improve wording". Null when there is nothing to improve. */
export async function improveWordingAction(text: string, ai: boolean) {
  return run(async () => {
    const t = String(text ?? "").trim().slice(0, 1000);
    if (!t) throw new AppError("Write something first");
    return (await betterWording({ items: [{ id: "text", text: t }] }, ai === true)).text ?? null;
  });
}
/** Improve Resume's AI suggestions, by the text's id. */
export async function improveResumeWordingAction(resumeId: string) {
  return run(async () => {
    const { resume } = await atsTarget(resumeId, "");
    const { items, summary, skills, role } = await student.resumeTexts(await getActor(), resume);
    return betterWording({ items: [{ id: "summary", text: summary }, ...items.filter((x) => x.text).map(({ id, text }) => ({ id, text }))], skills, role }, true);
  });
}
export async function saveImprovedResumeAction(resumeId: string, values: unknown) {
  return run(async () => { const r = await student.saveImprovedResume(await getActor(), resumeId, values); rp("/student/resumes"); return r.id; }, "Saved as a new version");
}

export async function uploadResumeAction(fd: FormData) {
  const res = await run(async () => {
    const actor = await getActor();
    if (!actor?.studentId) throw new AppError("Student account required", 403);
    const f = await saveUpload(fd.get("file") as File, "resume", `resumes/${actor.studentId}`);
    // Is it a resume? One that isn't, or can't be read, is not kept.
    const ats = await checkUploadedResume(f).catch(async (e) => {
      await storage().remove(f.key).catch((err) => console.error("[storage] remove failed", err));
      throw e;
    });
    // No score while Career Readiness is switched off (AI Control Center).
    const scored = (await getSetting("aiReadiness")) ? ats : null;
    const added = await student.addUploadedResume(actor, f, String(fd.get("name") ?? ""), scored);
    // "Replace": the new file becomes the primary resume. Applications keep the one they were sent with.
    if (fd.get("makeDefault")) await student.setDefaultResume(actor, added.id);
    rp("/student/resumes");
    return scored?.atsScore ?? null;
  });
  return res.ok ? { ...res, message: res.data === null ? "Resume uploaded" : `Resume uploaded · ATS score ${res.data}/100` } : res;
}
export async function setDefaultResumeAction(id: string) {
  return run(async () => { await student.setDefaultResume(await getActor(), id); rp("/student/resumes"); return true; }, "Default resume updated");
}
export async function deleteResumeAction(id: string) {
  return run(async () => { await student.deleteResume(await getActor(), id); rp("/student/resumes"); return true; }, "Resume deleted");
}
export async function buildResumeAction(values: ResumeBuilderInput) {
  return run(async () => { const actor = await getActor(); const r = await student.buildResume(actor, values); await student.clearResumeDraft(actor); rp("/student/resumes"); return r.id; }, "Saved to my resumes");
}
export async function saveResumeDraftAction(values: unknown) {
  return run(async () => { await student.saveResumeDraft(await getActor(), values); rp("/student/resumes/new"); return true; }, "Draft saved");
}
/** Create Resume's "Import existing resume": keeps the file as one of their resumes and reads what the builder can start with. */
export async function importResumeAction(fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    if (!actor?.studentId) throw new AppError("Student account required", 403);
    const f = await saveUpload(fd.get("file") as File, "resume", `resumes/${actor.studentId}`);
    const discard = async (e: unknown) => { await storage().remove(f.key).catch((err) => console.error("[storage] remove failed", err)); throw e; };
    const ats = await checkUploadedResume(f).catch(discard);
    const found = await readResumeDetails(f).catch(discard);
    await student.addUploadedResume(actor, f, "", (await getSetting("aiReadiness")) ? ats : null);
    rp("/student/resumes");
    return found;
  }, "Resume imported. Check the details before you save");
}
export async function resumeLinksAction(id: string) {
  return run(async () => student.resumeLinks(await getActor(), id));
}
export async function previewResumeAction(values: ResumeDetails) {
  return run(async () => student.previewResume(await getActor(), values), "Preview updated");
}
/** The PDF as base64: it is built from details typed on the page, so there is no stored file to link to. */
export async function downloadResumeAction(values: ResumeDownloadInput) {
  return run(async () => (await student.downloadResume(await getActor(), values)).toString("base64"));
}
/** The resume and, if given, the job (a posted job by id, or pasted text) for an ATS check. */
async function atsTarget(resumeId: string, jobText: string, jobId?: string) {
  await requireFeatureOn("aiReadiness", "Resume scoring");
  const actor = await getActor();
  if (!actor?.studentId) throw new AppError("Student account required", 403);
  const resume = await db.resume.findFirst({ where: { id: resumeId, studentId: actor.studentId } });
  if (!resume) throw new AppError("Resume not found", 404);
  const text = jobText.slice(0, 12000);
  // A posted job keeps its required skills, degrees and experience; the student may still edit its text.
  const job = jobId ? atsJobInput((await getJobForStudent(actor, jobId)).job, text) : text.trim() ? { title: "Target role", text } : undefined;
  return { resume, job };
}
export async function checkResumeAtsAction(resumeId: string, jobText = "", jobId?: string) {
  return run(async () => {
    const { resume, job } = await atsTarget(resumeId, jobText, jobId);
    const report = await scoreResume(resume, job);
    revalidatePath("/student/resumes");
    return report;
  }, "ATS check complete");
}
export async function reviewResumeAiAction(resumeId: string, jobText = "", jobId?: string) {
  return run(async () => {
    const { resume, job } = await atsTarget(resumeId, jobText, jobId);
    const { reviewResumeWithAi } = await import("@/lib/ats/ai-review");
    const report = await scoreResume(resume, job);
    return recordAi("review", (await getActor())?.id ?? null, () => reviewResumeWithAi(report));
  }, "AI review complete");
}
/** Recommended for You: the student pressed "Match with AI" and agreed to their resume's text being sent. */
export async function matchResumeWithAiAction() {
  return run(async () => {
    const actor = await getActor();
    if (!actor?.studentId) throw new AppError("Student account required", 403);
    rateLimit(`resume-ai:${actor.id}`, 5, 60 * 60_000);
    await addAiResumeSkills(actor.studentId, actor.id);
    rp("/student/jobs"); rp("/student");
    return true;
  }, "Your recommendations now use the AI's reading of your resume");
}
export async function portfolioSettingsAction(values: { published: boolean; slug: string }) {
  return run(async () => { const slug = await student.updatePortfolioSettings(await getActor(), values); rp("/student/portfolio"); rp("/student/profile"); return slug; }, "Portfolio settings saved");
}
export async function setProfilePublicAction(published: boolean) {
  return run(async () => { const slug = await student.setProfilePublic(await getActor(), published === true); rp("/student/portfolio"); rp("/student/profile"); return slug; }, published ? "Your public profile is on" : "Your profile is private again");
}

export async function toggleSaveJobAction(jobId: string) {
  return run(async () => { const r = await toggleSaveJob(await getActor(), jobId); rp("/student/jobs"); rp("/student/applications"); rp("/student/saved-jobs"); return r; });
}
export async function applyAction(values: ApplyInput) {
  return run(async () => {
    const app = await applyToJob(await getActor(), values);
    rp("/student"); rp("/student/applications"); rp("/student/jobs");
    return { id: app.id };
  }, "Application submitted!");
}
export async function withdrawAction(id: string, reason?: string) {
  return run(async () => { await withdrawApplication(await getActor(), id, reason); rp("/student/applications"); rp("/student"); return true; }, "Application withdrawn");
}
export async function confirmInterviewAction(id: string) {
  return run(async () => { await confirmInterview(await getActor(), id); rp("/student/interviews"); return true; }, "Attendance confirmed");
}
export async function requestRescheduleAction(id: string, values: unknown) {
  return run(async () => { await requestInterviewReschedule(await getActor(), id, values); rp("/student/interviews"); return true; }, "Reschedule request sent to the employer");
}
export async function saveSearchAction(name: string, query: Record<string, string>) {
  return run(async () => { const { saveSearch } = await import("@/lib/services/saved-searches"); await saveSearch(await getActor(), name, query); rp("/student/jobs"); return true; }, "Search saved");
}
export async function deleteSavedSearchAction(id: string) {
  return run(async () => { const { deleteSavedSearch } = await import("@/lib/services/saved-searches"); await deleteSavedSearch(await getActor(), id); rp("/student/jobs"); return true; }, "Saved search removed");
}
export async function updateSkillsAction(values: unknown) {
  return run(async () => { await student.updateSkills(await getActor(), values); rp("/student/profile"); return true; }, "Skills saved");
}
export async function uploadDocumentAction(fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `documents/${actor?.studentId}`);
    await student.addStudentDocument(actor, String(fd.get("kind") ?? "") as never, f, String(fd.get("name") ?? ""));
    rp("/student/settings");
    return true;
  }, "Document uploaded");
}
export async function deleteDocumentAction(id: string) {
  return run(async () => { await student.deleteStudentDocument(await getActor(), id); rp("/student/settings"); return true; }, "Document deleted");
}
export async function offerClarificationAction(offerId: string, message: string) {
  return run(async () => { const { requestOfferClarification } = await import("@/lib/services/hiring"); await requestOfferClarification(await getActor(), offerId, message); revalidatePath("/student/offers"); return true; }, "Question sent to the employer");
}
export async function respondOfferAction(id: string, accept: boolean, reason?: string) {
  return run(async () => { await respondToOffer(await getActor(), id, accept, reason); rp("/student/offers"); rp("/student"); return true; }, accept ? "Offer accepted — congratulations!" : "Offer declined");
}
export async function registerDriveAction(id: string) {
  return run(async () => { await registerForDrive(await getActor(), id); rp(`/student/drives/${id}`); rp("/student/drives"); return true; }, "Registered for drive");
}
export async function unregisterDriveAction(id: string) {
  return run(async () => { await unregisterFromDrive(await getActor(), id); rp(`/student/drives/${id}`); rp("/student/drives"); return true; }, "Registration cancelled");
}
export async function registerEventAction(id: string) {
  return run(async () => { await registerForEvent(await getActor(), id); rp("/student/events"); return true; }, "Registered");
}
export async function unregisterEventAction(id: string) {
  return run(async () => { await unregisterFromEvent(await getActor(), id); rp("/student/events"); return true; }, "Registration cancelled");
}
export async function internshipProgressAction(id: string, values: unknown) {
  return run(async () => { await addInternshipUpdate(await getActor(), id, values); rp("/student/internships"); return true; }, "Update posted");
}

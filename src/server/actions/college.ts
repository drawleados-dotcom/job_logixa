"use server";
import { revalidatePath } from "next/cache";
import type { DriveStatus, EventStatus, PartnershipStage } from "@prisma/client";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import { saveUpload } from "@/lib/storage";
import { AppError } from "@/lib/errors";
import * as college from "@/lib/services/college";
import * as drives from "@/lib/services/drives";
import * as internships from "@/lib/services/internships";
import * as partnerships from "@/lib/services/partnerships";
import * as events from "@/lib/services/events";
import type { CollegeStudentInput, DriveInput } from "@/lib/validation/college";
import * as placements from "@/lib/services/placements";
import * as announcements from "@/lib/services/announcements";
import { updatePlacementPolicy, type PlacementPolicyInput } from "@/lib/services/placement-policy";

const rp = (...p: string[]) => p.forEach((x) => revalidatePath(x));

export async function upsertDepartmentAction(values: unknown) {
  return run(async () => { await college.upsertDepartment(await getActor(), values); rp("/college/departments"); return true; }, "Department saved");
}
export async function deleteDepartmentAction(id: string) {
  return run(async () => { await college.deleteDepartment(await getActor(), id); rp("/college/departments"); return true; }, "Department deleted");
}
export async function upsertCourseAction(values: unknown) {
  return run(async () => { await college.upsertCourse(await getActor(), values); rp("/college/departments"); return true; }, "Course saved");
}
export async function deleteCourseAction(id: string) {
  return run(async () => { await college.deleteCourse(await getActor(), id); rp("/college/departments"); return true; }, "Course deleted");
}
export async function addAcademicYearAction(values: unknown) {
  return run(async () => { await college.addAcademicYear(await getActor(), values); rp("/college/departments"); return true; }, "Academic year added");
}
export async function currentAcademicYearAction(id: string) {
  return run(async () => { await college.setCurrentAcademicYear(await getActor(), id); rp("/college/departments"); return true; }, "Current year updated");
}
export async function deleteAcademicYearAction(id: string) {
  return run(async () => { await college.deleteAcademicYear(await getActor(), id); rp("/college/departments"); return true; }, "Academic year deleted");
}

export async function addStudentAction(values: CollegeStudentInput) {
  return run(async () => {
    const r = await college.addCollegeStudent(await getActor(), values);
    rp("/college/students", "/college");
    return { status: r.status, inviteUrl: process.env.SMTP_HOST ? null : r.inviteUrl };
  }, "Student added");
}
export async function importStudentsAction(fd: FormData) {
  return run(async () => {
    const file = fd.get("file") as File | null;
    if (!file || typeof file === "string" || !file.size) throw new AppError("Choose a .csv or .xlsx file");
    if (file.size > 5 * 1024 * 1024) throw new AppError("File too large (max 5 MB)");
    const rows = await college.parseStudentFile(Buffer.from(await file.arrayBuffer()), file.name);
    const r = await college.importStudents(await getActor(), rows, { sendInvites: fd.get("sendInvites") === "on" });
    rp("/college/students", "/college");
    return r;
  });
}
export async function resendInviteAction(studentId: string) {
  return run(async () => { await college.resendStudentInvite(await getActor(), studentId); return true; }, "Invitation re-sent");
}
export async function reviewLinkAction(studentId: string, approve: boolean) {
  return run(async () => { await college.reviewCollegeLink(await getActor(), studentId, approve); rp("/college/students", "/college"); return true; }, approve ? "Student verified" : "Request rejected");
}
export async function updateCollegeStudentAction(studentId: string, values: unknown) {
  return run(async () => { await college.updateCollegeStudent(await getActor(), studentId, values); rp(`/college/students/${studentId}`, "/college/students"); return true; }, "Student record updated");
}
export async function removeCollegeStudentAction(studentId: string) {
  return run(async () => { await college.removeCollegeStudent(await getActor(), studentId); rp("/college/students"); return true; }, "Student unlinked");
}

export async function createDriveAction(values: DriveInput) {
  return run(async () => { const d = await drives.createDrive(await getActor(), values); rp("/college/drives"); return { id: d.id }; }, "Drive created");
}
export async function updateDriveAction(id: string, values: DriveInput) {
  return run(async () => { await drives.updateDrive(await getActor(), id, values); rp(`/college/drives/${id}`); return true; }, "Drive updated");
}
export async function driveStatusAction(id: string, status: DriveStatus) {
  return run(async () => {
    const r = await drives.setDriveStatus(await getActor(), id, status);
    rp(`/college/drives/${id}`, "/college/drives");
    return r;
  }, status === "PUBLISHED" ? "Drive published — eligible students notified" : `Drive ${status.toLowerCase()}`);
}
export async function inviteDriveCompanyAction(driveId: string, companyId: string, message?: string) {
  return run(async () => { await drives.inviteCompanyToDrive(await getActor(), driveId, companyId, message); rp(`/college/drives/${driveId}`); return true; }, "Company invited");
}
export async function addScheduleItemAction(driveId: string, values: unknown) {
  return run(async () => { await drives.addScheduleItem(await getActor(), driveId, values); rp(`/college/drives/${driveId}`); return true; }, "Schedule updated");
}
export async function deleteScheduleItemAction(id: string, driveId: string) {
  return run(async () => { await drives.deleteScheduleItem(await getActor(), id); rp(`/college/drives/${driveId}`); return true; }, "Removed");
}

export async function shareInternshipAction(jobId: string, note?: string) {
  return run(async () => { const r = await internships.shareInternship(await getActor(), jobId, note); rp("/college/internships"); return r; }, "Shared with eligible students");
}
export async function manualInternshipAction(values: unknown) {
  return run(async () => { await internships.createManualInternship(await getActor(), values); rp("/college/internships"); return true; }, "Internship recorded");
}

export async function upsertPartnershipAction(values: unknown) {
  return run(async () => { await partnerships.upsertPartnership(await getActor(), values); rp("/college/partnerships"); return true; }, "Partnership saved");
}
export async function movePartnershipAction(id: string, stage: PartnershipStage) {
  return run(async () => { await partnerships.movePartnership(await getActor(), id, stage); rp("/college/partnerships"); return true; }, "Stage updated");
}
export async function uploadMouAction(id: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `mou/${actor?.org?.id}`);
    await partnerships.setMou(actor, id, f.key);
    rp("/college/partnerships");
    return true;
  }, "MoU uploaded");
}
export async function deletePartnershipAction(id: string) {
  return run(async () => { await partnerships.deletePartnership(await getActor(), id); rp("/college/partnerships"); return true; }, "Partnership deleted");
}

export async function upsertEventAction(id: string | null, values: unknown) {
  return run(async () => { const eid = await events.upsertEvent(await getActor(), id, values); rp("/college/events"); if (id) rp(`/college/events/${id}`); return { id: eid }; }, "Event saved");
}
export async function eventStatusAction(id: string, status: EventStatus) {
  return run(async () => { await events.setEventStatus(await getActor(), id, status); rp(`/college/events/${id}`, "/college/events"); return true; }, `Event ${status.toLowerCase()}`);
}
export async function deleteEventAction(id: string) {
  return run(async () => { await events.deleteEvent(await getActor(), id); rp("/college/events"); return true; }, "Event deleted");
}
export async function addSpeakerAction(eventId: string, values: unknown) {
  return run(async () => { await events.addSpeaker(await getActor(), eventId, values); rp(`/college/events/${eventId}`); return true; }, "Speaker added");
}
export async function removeSpeakerAction(id: string, eventId: string) {
  return run(async () => { await events.removeSpeaker(await getActor(), id); rp(`/college/events/${eventId}`); return true; }, "Speaker removed");
}
export async function inviteEventCompanyAction(eventId: string, companyId: string) {
  return run(async () => { await events.inviteCompanyToEvent(await getActor(), eventId, companyId); rp(`/college/events/${eventId}`); return true; }, "Company invited");
}
export async function attendanceAction(eventId: string, ids: string[]) {
  return run(async () => { await events.setAttendance(await getActor(), eventId, ids); rp(`/college/events/${eventId}`); return true; }, "Attendance saved");
}
export async function issueCertificatesAction(eventId: string) {
  return run(async () => { const n = await events.issueCertificates(await getActor(), eventId); rp(`/college/events/${eventId}`); return n; }, "Certificates issued");
}
export async function uploadEventMaterialAction(eventId: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const f = await saveUpload(fd.get("file") as File, "document", `events/${eventId}`);
    await events.addEventMaterial(actor, eventId, f);
    rp(`/college/events/${eventId}`);
    return true;
  }, "Material uploaded");
}
export async function deleteEventMaterialAction(id: string, eventId: string) {
  return run(async () => { await events.deleteEventMaterial(await getActor(), id); rp(`/college/events/${eventId}`); return true; }, "Material deleted");
}

export async function verifyPlacementAction(applicationId: string) {
  return run(async () => { await placements.verifyPlacement(await getActor(), applicationId); rp("/college/placements", "/college"); return true; }, "Placement verified");
}
export async function verifyAcademicsAction(studentId: string, verified: boolean) {
  return run(async () => { await placements.verifyAcademicRecord(await getActor(), studentId, verified); rp(`/college/students/${studentId}`, "/college/students"); return true; }, verified ? "Academic record verified" : "Verification cleared");
}
export async function createAnnouncementAction(values: announcements.AnnouncementInput) {
  return run(async () => { const r = await announcements.createCollegeAnnouncement(await getActor(), values); rp("/college/announcements"); return { ...r, message: `Announcement posted to ${r.audience} student${r.audience === 1 ? "" : "s"}` }; });
}
export async function deleteAnnouncementAction(id: string) {
  return run(async () => { await announcements.deleteAnnouncement(await getActor(), id); rp("/college/announcements", "/admin/communications/announcements"); return true; }, "Announcement deleted");
}
export async function placementPolicyAction(values: PlacementPolicyInput) {
  return run(async () => { await updatePlacementPolicy(await getActor(), values); rp("/college/policy"); return true; }, "Placement policy saved");
}

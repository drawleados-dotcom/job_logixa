import type { EventStatus } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, requireStudent, PLACEMENT_ROLES, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { eventSchema, speakerSchema } from "../validation/college";
import { storage } from "../storage";
import { generateCertificatePdf } from "../pdf";
import { formatDate, formatDateTime, humanize } from "../utils";

const STAFF = [...PLACEMENT_ROLES, "FACULTY" as const];

async function loadCollegeEvent(orgId: string, id: string) {
  const e = await db.event.findFirst({ where: { id, orgId } });
  if (!e) throw new NotFoundError("Event");
  return e;
}

export async function upsertEvent(actor: Actor | null, id: string | null, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const v = eventSchema.parse(input);
  if (id) {
    const e = await loadCollegeEvent(orgId, id);
    if (["COMPLETED", "CANCELLED"].includes(e.status)) throw new AppError("This event can no longer be edited");
    await db.event.update({ where: { id }, data: v });
    return id;
  }
  const e = await db.event.create({ data: { ...v, orgId } });
  await activity({ orgId, actorId: actor!.id, entityType: "Event", entityId: e.id, action: "event.created", summary: `Created ${humanize(v.type).toLowerCase()} "${v.title}"` });
  return e.id;
}

const FLOW: Record<EventStatus, EventStatus[]> = { DRAFT: ["PUBLISHED", "CANCELLED"], PUBLISHED: ["COMPLETED", "CANCELLED"], COMPLETED: [], CANCELLED: [] };

export async function setEventStatus(actor: Actor | null, id: string, status: EventStatus) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const e = await loadCollegeEvent(orgId, id);
  if (!FLOW[e.status].includes(status)) throw new AppError(`Cannot change a ${e.status.toLowerCase()} event to ${status.toLowerCase()}`);
  await db.event.update({ where: { id }, data: { status } });
  if (status === "PUBLISHED") {
    const students = await db.studentProfile.findMany({ where: { collegeId: orgId, collegeLinkStatus: "VERIFIED" }, select: { userId: true } });
    await notify({ userIds: students.map((s) => s.userId), type: "event.published", title: `${humanize(e.type)}: ${e.title}`, body: `${formatDateTime(e.startsAt)}${e.venue ? ` · ${e.venue}` : ""}. Register now.`, link: "/student/events", email: false });
  }
  if (status === "CANCELLED") {
    const regs = await db.eventRegistration.findMany({ where: { eventId: id }, select: { student: { select: { userId: true } } } });
    await notify({ userIds: regs.map((r) => r.student.userId), type: "event.cancelled", title: `Cancelled: ${e.title}`, link: "/student/events" });
  }
}

export async function deleteEvent(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const e = await loadCollegeEvent(orgId, id);
  if (e.status !== "DRAFT") throw new AppError("Only draft events can be deleted; cancel published events instead");
  await db.event.delete({ where: { id } });
}

export async function addSpeaker(actor: Actor | null, eventId: string, input: unknown) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  await loadCollegeEvent(orgId, eventId);
  return db.eventSpeaker.create({ data: { ...speakerSchema.parse(input), eventId } });
}
export async function removeSpeaker(actor: Actor | null, speakerId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const r = await db.eventSpeaker.deleteMany({ where: { id: speakerId, event: { orgId } } });
  if (!r.count) throw new NotFoundError("Speaker");
}

export async function inviteCompanyToEvent(actor: Actor | null, eventId: string, companyId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const e = await loadCollegeEvent(orgId, eventId);
  const company = await db.organization.findFirst({ where: { id: companyId, type: "COMPANY", status: "VERIFIED" } });
  if (!company) throw new AppError("Company not found or not verified");
  await db.eventCompany.upsert({ where: { eventId_companyId: { eventId, companyId } }, update: { status: "INVITED" }, create: { eventId, companyId } });
  await notify({ userIds: await orgMemberIds(companyId, RECRUITER_ROLES), type: "event.invite", title: `${actor!.org!.name} invited you: ${e.title}`, body: `${humanize(e.type)} on ${formatDateTime(e.startsAt)}`, link: "/company/events" });
}

export async function respondEventInvite(actor: Actor | null, inviteId: string, accept: boolean) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const inv = await db.eventCompany.findFirst({ where: { id: inviteId, companyId: orgId }, include: { event: true } });
  if (!inv) throw new NotFoundError("Invitation");
  await db.eventCompany.update({ where: { id: inv.id }, data: { status: accept ? "ACCEPTED" : "DECLINED" } });
  await notify({ userIds: await orgMemberIds(inv.event.orgId, STAFF), type: "event.invite_response", title: `${actor!.org!.name} ${accept ? "accepted" : "declined"}: ${inv.event.title}`, link: `/college/events/${inv.eventId}`, email: false });
}

export async function registerForEvent(actor: Actor | null, eventId: string) {
  const { studentId } = requireStudent(actor);
  const s = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const e = await db.event.findFirst({ where: { id: eventId, orgId: s.collegeId ?? "-", status: "PUBLISHED" }, include: { _count: { select: { registrations: true } } } });
  if (!e || s.collegeLinkStatus !== "VERIFIED") throw new NotFoundError("Event");
  if (e.startsAt < new Date()) throw new AppError("This event has already started");
  if (e.capacity && e._count.registrations >= e.capacity) throw new AppError("This event is full");
  return db.eventRegistration.upsert({ where: { eventId_studentId: { eventId, studentId } }, update: {}, create: { eventId, studentId } });
}

export async function unregisterFromEvent(actor: Actor | null, eventId: string) {
  const { studentId } = requireStudent(actor);
  await db.eventRegistration.deleteMany({ where: { eventId, studentId, attended: false } });
}

export async function setAttendance(actor: Actor | null, eventId: string, attendedRegistrationIds: string[]) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const e = await loadCollegeEvent(orgId, eventId);
  if (e.startsAt > new Date()) throw new AppError("Attendance can be recorded once the event starts");
  await db.$transaction([
    db.eventRegistration.updateMany({ where: { eventId, id: { in: attendedRegistrationIds } }, data: { attended: true } }),
    db.eventRegistration.updateMany({ where: { eventId, id: { notIn: attendedRegistrationIds }, certificateIssuedAt: null }, data: { attended: false } }),
  ]);
}

export async function issueCertificates(actor: Actor | null, eventId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const e = await loadCollegeEvent(orgId, eventId);
  if (e.startsAt > new Date()) throw new AppError("Certificates can be issued after the event");
  const regs = await db.eventRegistration.findMany({ where: { eventId, attended: true, certificateIssuedAt: null }, include: { student: { select: { userId: true } } } });
  await db.eventRegistration.updateMany({ where: { id: { in: regs.map((r) => r.id) } }, data: { certificateIssuedAt: new Date() } });
  await notify({ userIds: regs.map((r) => r.student.userId), type: "event.certificate", title: `Certificate issued: ${e.title}`, body: "Download it from Events.", link: "/student/events" });
  return regs.length;
}

/** Generated on demand – only for the attendee (or the hosting college). */
export async function eventCertificatePdf(actor: Actor | null, registrationId: string) {
  if (!actor) throw new ForbiddenError();
  const r = await db.eventRegistration.findUnique({ where: { id: registrationId }, include: { event: { include: { org: true } }, student: { include: { user: true } } } });
  if (!r || !r.certificateIssuedAt) throw new NotFoundError("Certificate");
  if (r.student.userId !== actor.id && actor.org?.id !== r.event.orgId) throw new NotFoundError("Certificate");
  return generateCertificatePdf({
    title: `Certificate of ${r.event.type === "WORKSHOP" ? "Completion" : "Participation"}`,
    recipient: r.student.user.name,
    body: `has ${r.event.type === "WORKSHOP" ? "successfully completed" : "participated in"} the ${humanize(r.event.type).toLowerCase()} "${r.event.title}" held on ${formatDate(r.event.startsAt)}.`,
    issuer: r.event.org.name,
    date: formatDate(r.certificateIssuedAt),
    certificateId: r.id,
  });
}

export async function addEventMaterial(actor: Actor | null, eventId: string, file: { key: string; contentType: string; size: number; name: string }) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  await loadCollegeEvent(orgId, eventId);
  return db.eventMaterial.create({ data: { eventId, name: file.name, fileKey: file.key, mimeType: file.contentType, size: file.size } });
}
export async function deleteEventMaterial(actor: Actor | null, materialId: string) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: STAFF });
  const m = await db.eventMaterial.findFirst({ where: { id: materialId, event: { orgId } } });
  if (!m) throw new NotFoundError("Material");
  await db.eventMaterial.delete({ where: { id: m.id } });
  await storage().remove(m.fileKey).catch(() => {});
}

import type { OrgMemberRole } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { randomToken, sha256 } from "../crypto";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { emailLayout, sendEmail } from "../email";
import { hashPassword } from "../auth/password";
import { requireOrg, ORG_ADMIN_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { ORG_ROLES_COLLEGE, ORG_ROLES_COMPANY } from "../constants";
import { brandingSchema, collegeOnboardingSchema, collegeProfileSchema, companyOnboardingSchema, companyProfileSchema, hrContactSchema, inviteMemberSchema, memberRoleSchema, notificationPrefsSchema, placementContactSchema, recruitmentSlaSchema, type BrandingInput, type CollegeOnboardingInput, type CollegeProfileInput, type CompanyOnboardingInput, type CompanyProfileInput, type HrContactInput, type PlacementContactInput, type RecruitmentSlaInput } from "../validation/org";
import { HR_APPROVER_ROLES } from "../permissions";
import { NOTIFICATION_KEYS } from "../notification-prefs";
import { slugify } from "../utils";
import { subscriptionName } from "../plans";
import { isAdminRole } from "../permissions";
import { notify } from "../notify";

/** A company or college finished onboarding and waits for approval: tell the admins (in the app and by email). */
async function notifyAdminsAwaitingApproval(actor: Actor) {
  const org = actor.org;
  if (!org || org.status !== "PENDING") return;
  const admins = await db.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
  const kind = org.type === "COMPANY" ? "company" : "college";
  await notify({
    userIds: admins.map((a) => a.id),
    type: "org.awaiting_approval",
    title: `New ${kind} waiting for approval: ${org.name}`,
    body: `${actor.name} (${actor.email}) finished setting up ${org.name}. Approve or reject it in ${kind === "company" ? "Companies" : "Colleges"}.`,
    link: `${kind === "company" ? "/admin/companies" : "/admin/colleges"}?status=PENDING`,
  });
}

export async function updateCompanyProfile(actor: Actor | null, input: CompanyProfileInput | CompanyOnboardingInput, opts: { completeOnboarding?: boolean } = {}) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });
  const { acceptDeclaration, declarationName, ...data } = (opts.completeOnboarding ? companyOnboardingSchema : companyProfileSchema).parse(input);
  const org = await db.organization.findUniqueOrThrow({ where: { id: orgId } });
  // The authorized-representative declaration must be accepted once (at onboarding at the latest)
  const declaration = acceptDeclaration && declarationName ? { declarationName, declarationAcceptedAt: org.declarationAcceptedAt ?? new Date() } : {};
  if (!org.declarationAcceptedAt && !declaration.declarationAcceptedAt && opts.completeOnboarding) throw new AppError("Enter the authorized representative's name and accept the declaration");
  await db.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: orgId }, data: { ...data, ...declaration } });
    if (opts.completeOnboarding) await tx.user.update({ where: { id: actor!.id }, data: { onboardedAt: new Date() } });
    await audit({ actorId: actor!.id, orgId, action: opts.completeOnboarding ? "org.onboarded" : "org.profile_updated", entityType: "Organization", entityId: orgId }, tx);
  });
  if (opts.completeOnboarding) await notifyAdminsAwaitingApproval(actor!);
}

export async function updateCollegeProfile(actor: Actor | null, input: CollegeProfileInput | CollegeOnboardingInput, opts: { completeOnboarding?: boolean } = {}) {
  const { orgId } = requireOrg(actor, "COLLEGE", { roles: ORG_ADMIN_ROLES });
  const { departments, ...data } = (opts.completeOnboarding ? collegeOnboardingSchema : collegeProfileSchema).parse(input);
  await db.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: orgId }, data });
    if (departments) {
      for (const entry of departments.split(",").map((s) => s.trim()).filter(Boolean)) {
        const [name, codeRaw] = entry.split(":").map((s) => s.trim());
        const code = (codeRaw || slugify(name!).replace(/-/g, "").slice(0, 6)).toUpperCase();
        await tx.department.upsert({ where: { orgId_code: { orgId, code } }, update: { name: name! }, create: { orgId, name: name!, code } });
      }
    }
    if (opts.completeOnboarding) await tx.user.update({ where: { id: actor!.id }, data: { onboardedAt: new Date() } });
    await audit({ actorId: actor!.id, orgId, action: opts.completeOnboarding ? "org.onboarded" : "org.profile_updated", entityType: "Organization", entityId: orgId }, tx);
  });
  if (opts.completeOnboarding) await notifyAdminsAwaitingApproval(actor!);
}

/** The HR contact or placement officer, asked for on the first visit after approval while it is missing. */
export async function contactToAdd(actor: Actor): Promise<{ type: "COMPANY" | "COLLEGE"; values: Record<string, string> } | null> {
  if (!actor.org || !actor.memberRole || !ORG_ADMIN_ROLES.includes(actor.memberRole)) return null;
  const o = await db.organization.findUnique({ where: { id: actor.org.id }, select: { type: true, hrContactName: true, hrContactDesignation: true, hrContactEmail: true, hrContactPhone: true, placementOfficer: true, placementEmail: true, placementPhone: true } });
  if (!o) return null;
  if (o.type === "COMPANY") {
    if (o.hrContactName && o.hrContactEmail && o.hrContactPhone) return null;
    return { type: o.type, values: { hrContactName: o.hrContactName ?? "", hrContactDesignation: o.hrContactDesignation ?? "", hrContactEmail: o.hrContactEmail ?? "", hrContactPhone: o.hrContactPhone ?? "" } };
  }
  if (o.placementOfficer && o.placementEmail) return null;
  return { type: o.type, values: { placementOfficer: o.placementOfficer ?? "", placementEmail: o.placementEmail ?? "", placementPhone: o.placementPhone ?? "" } };
}

export async function saveContact(actor: Actor | null, input: HrContactInput | PlacementContactInput) {
  const type = actor?.org?.type ?? "COMPANY";
  const { orgId } = requireOrg(actor, type, { roles: ORG_ADMIN_ROLES });
  await db.organization.update({ where: { id: orgId }, data: type === "COMPANY" ? hrContactSchema.parse(input) : placementContactSchema.parse(input) });
  await audit({ actorId: actor!.id, orgId, action: "org.contact_updated", entityType: "Organization", entityId: orgId });
}

export async function setOrgLogo(actor: Actor | null, key: string) {
  const type = actor?.org?.type ?? "COMPANY";
  const { orgId } = requireOrg(actor, type, { roles: ORG_ADMIN_ROLES });
  await db.organization.update({ where: { id: orgId }, data: { logoKey: key } });
}

export async function addOrgDocument(actor: Actor | null, file: { key: string; contentType: string; size: number; name: string }) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY", { roles: ORG_ADMIN_ROLES });
  const doc = await db.orgDocument.create({ data: { orgId, name: file.name, fileKey: file.key, mimeType: file.contentType, size: file.size } });
  await audit({ actorId: actor!.id, orgId, action: "org.document_uploaded", entityType: "OrgDocument", entityId: doc.id });
  return doc;
}

export async function deleteOrgDocument(actor: Actor | null, docId: string) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY", { roles: ORG_ADMIN_ROLES });
  const doc = await db.orgDocument.findFirst({ where: { id: docId, orgId } });
  if (!doc) throw new NotFoundError("Document");
  await db.orgDocument.delete({ where: { id: doc.id } });
  await audit({ actorId: actor!.id, orgId, action: "org.document_deleted", entityType: "OrgDocument", entityId: doc.id });
}

export const assertCanBrand = (actor: Actor | null) => void requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });

/** Settings → Company Profile & Branding: the banner students see above the company's jobs. */
export async function setOrgBanner(actor: Actor | null, key: string | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });
  await db.organization.update({ where: { id: orgId }, data: { bannerKey: key } });
  await audit({ actorId: actor!.id, orgId, action: key ? "org.banner_updated" : "org.banner_removed", entityType: "Organization", entityId: orgId });
}

export async function updateBranding(actor: Actor | null, input: BrandingInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });
  const v = brandingSchema.parse(input);
  await db.organization.update({
    where: { id: orgId },
    data: {
      description: v.description, mission: v.mission || null, culture: v.culture || null,
      employeeStories: { set: v.employeeStories.map((x) => ({ name: x.name, role: x.role || null, story: x.story })) },
      internshipPrograms: { set: v.internshipPrograms.map((x) => ({ title: x.title, duration: x.duration || null, description: x.description || null })) },
    },
  });
  await audit({ actorId: actor!.id, orgId, action: "org.branding_updated", entityType: "Organization", entityId: orgId });
}

/** Settings → Recruitment SLAs. HR managers and administrators set them; the bottleneck detector and health score use them at once. */
export async function updateRecruitmentSla(actor: Actor | null, input: RecruitmentSlaInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: HR_APPROVER_ROLES });
  const v = recruitmentSlaSchema.parse(input);
  await db.organization.update({ where: { id: orgId }, data: { recruitmentSla: { set: v } } });
  await audit({ actorId: actor!.id, orgId, action: "org.sla_updated", entityType: "Organization", entityId: orgId, meta: v });
}

/** Settings → Notifications: each member chooses for themselves. */
export async function updateNotificationPrefs(actor: Actor | null, input: { enabled: string[] }) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY");
  const { enabled } = notificationPrefsSchema.parse(input);
  const muted = NOTIFICATION_KEYS.filter((k) => !enabled.includes(k));
  await db.orgMember.update({ where: { orgId_userId: { orgId, userId: actor!.id } }, data: { mutedNotifications: { set: muted } } });
}

// ───────── Team management ─────────

export async function inviteMember(actor: Actor | null, input: { email: string; role: string }) {
  const type = actor?.org?.type ?? "COMPANY";
  const { orgId } = requireOrg(actor, type, { roles: ORG_ADMIN_ROLES });
  const { email, role } = inviteMemberSchema.parse(input);
  const allowed = (type === "COMPANY" ? ORG_ROLES_COMPANY : ORG_ROLES_COLLEGE) as readonly string[];
  if (!allowed.includes(role)) throw new AppError("That role is not available for this organization type");

  const existingUser = await db.user.findUnique({ where: { email }, include: { memberships: true } });
  if (existingUser && (existingUser.memberships.length || existingUser.role === "STUDENT" || isAdminRole(existingUser.role)))
    throw new ConflictError("This email already belongs to another account or organization");

  const sub = await db.subscription.findUnique({ where: { orgId } });
  const [members, pending] = await Promise.all([db.orgMember.count({ where: { orgId } }), db.orgInvite.count({ where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() } } })]);
  if (sub && members + pending >= sub.seats) throw new AppError(`Your ${subscriptionName(sub)} plan allows ${sub.seats} team seats. See Plans & Billing for a bigger plan, or ask Talentsphere support.`);

  const raw = randomToken();
  const invite = await db.orgInvite.create({ data: { orgId, email, role: role as OrgMemberRole, tokenHash: sha256(raw), invitedById: actor!.id, expiresAt: new Date(Date.now() + 7 * 86400_000) } });
  const url = `${env.appUrl}/invite/${raw}?kind=org`;
  await sendEmail({ to: email, subject: `You're invited to join ${actor!.org!.name} on Logixa`, html: emailLayout(`Join ${actor!.org!.name}`, `${actor!.name} invited you to join as <b>${role.replace("_", " ").toLowerCase()}</b>.`, { label: "Accept invitation", url }) });
  await audit({ actorId: actor!.id, orgId, action: "org.member_invited", entityType: "OrgInvite", entityId: invite.id, meta: { email, role } });
  return { invite, url };
}

export async function revokeInvite(actor: Actor | null, inviteId: string) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY", { roles: ORG_ADMIN_ROLES });
  const r = await db.orgInvite.deleteMany({ where: { id: inviteId, orgId, acceptedAt: null } });
  if (!r.count) throw new NotFoundError("Invite");
  await audit({ actorId: actor!.id, orgId, action: "org.invite_revoked", entityType: "OrgInvite", entityId: inviteId });
}

export async function getOrgInvite(raw: string) {
  const inv = await db.orgInvite.findUnique({ where: { tokenHash: sha256(raw) }, include: { org: true } });
  if (!inv || inv.acceptedAt || inv.expiresAt < new Date()) return null;
  return inv;
}

export async function acceptOrgInvite(raw: string, input: { name: string; password: string }) {
  const inv = await getOrgInvite(raw);
  if (!inv) throw new AppError("This invitation is invalid or has expired");
  const role = inv.org.type === "COMPANY" ? "COMPANY" : "COLLEGE";
  return db.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email: inv.email }, include: { memberships: true } });
    if (user && (user.memberships.length || user.role !== role)) throw new ConflictError("This email already belongs to another account");
    const passwordHash = await hashPassword(input.password);
    user = user
      ? await tx.user.update({ where: { id: user.id }, data: { name: input.name, passwordHash, status: "ACTIVE", emailVerifiedAt: new Date(), onboardedAt: new Date() }, include: { memberships: true } })
      : await tx.user.create({ data: { email: inv.email, name: input.name, passwordHash, role, emailVerifiedAt: new Date(), onboardedAt: new Date() }, include: { memberships: true } });
    await tx.orgMember.create({ data: { orgId: inv.orgId, userId: user.id, role: inv.role } });
    await tx.orgInvite.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
    await audit({ actorId: user.id, orgId: inv.orgId, action: "org.member_joined", entityType: "OrgMember", entityId: user.id }, tx);
    return user;
  });
}

export async function changeMemberRole(actor: Actor | null, input: { memberId: string; role: string }) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY", { roles: ORG_ADMIN_ROLES });
  const { memberId, role } = memberRoleSchema.parse(input);
  const m = await db.orgMember.findFirst({ where: { id: memberId, orgId } });
  if (!m) throw new NotFoundError("Member");
  if (m.role === "OWNER" && actor!.memberRole !== "OWNER") throw new ForbiddenError("Only an owner can change another owner");
  if (m.role === "OWNER" && role !== "OWNER" && (await db.orgMember.count({ where: { orgId, role: "OWNER" } })) <= 1) throw new AppError("An organization needs at least one owner");
  await db.orgMember.update({ where: { id: m.id }, data: { role } });
  await audit({ actorId: actor!.id, orgId, action: "org.member_role_changed", entityType: "OrgMember", entityId: m.id, meta: { from: m.role, to: role } });
}

export async function removeMember(actor: Actor | null, memberId: string) {
  const { orgId } = requireOrg(actor, actor?.org?.type ?? "COMPANY", { roles: ORG_ADMIN_ROLES });
  const m = await db.orgMember.findFirst({ where: { id: memberId, orgId } });
  if (!m) throw new NotFoundError("Member");
  if (m.userId === actor!.id) throw new AppError("You cannot remove yourself");
  if (m.role === "OWNER") throw new ForbiddenError("Owners cannot be removed; change their role first");
  await db.$transaction(async (tx) => {
    await tx.orgMember.delete({ where: { id: m.id } });
    // Removed staff lose access immediately
    await tx.session.deleteMany({ where: { userId: m.userId } });
    await tx.user.update({ where: { id: m.userId }, data: { status: "SUSPENDED" } });
    await audit({ actorId: actor!.id, orgId, action: "org.member_removed", entityType: "OrgMember", entityId: m.id }, tx);
  });
}

export async function createTicket(actor: Actor | null, input: { subject: string; body: string; priority?: string; category?: string }) {
  if (!actor) throw new ForbiddenError();
  const { ticketSchema } = await import("../validation/org");
  const v = ticketSchema.parse(input);
  return db.supportTicket.create({ data: { ...v, userId: actor.id, orgId: actor.org?.id } });
}

export async function replyTicket(actor: Actor | null, ticketId: string, body: string) {
  if (!actor) throw new ForbiddenError();
  const t = await db.supportTicket.findUnique({ where: { id: ticketId } });
  if (!t || (!isAdminRole(actor.role) && t.userId !== actor.id)) throw new NotFoundError("Ticket");
  if (!body.trim()) throw new AppError("Message cannot be empty");
  await db.ticketMessage.create({ data: { ticketId, authorId: actor.id, body: body.trim().slice(0, 5000) } });
  await db.supportTicket.update({ where: { id: ticketId }, data: { status: isAdminRole(actor.role) && t.status === "OPEN" ? "IN_PROGRESS" : t.status } });
  return t;
}

import type { ContentKind } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { ConflictError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify } from "../notify";
import { emailLayout, sendEmail } from "../email";
import { rateLimit } from "../rate-limit";
import { requireAdmin, requireSuperAdmin } from "../auth/guards";
import { confirmPassword } from "../auth/confirm-password";
import { issueToken } from "../auth/service";
import type { Actor } from "../auth/actor";
import { contactSchema, contentSchema, type ContactInput, type ContentInput } from "../validation/site";

export type { ContactInput, ContentInput };

// ───────── Platform admins (Super Admin only) ─────────

const adminInviteSchema = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().toLowerCase().email() });

/** Creates a Platform Admin account (operations: approvals, moderation, support) and emails an activation link. */
export async function invitePlatformAdmin(actor: Actor | null, input: { name: string; email: string }, ip?: string) {
  const sa = requireSuperAdmin(actor);
  const v = adminInviteSchema.parse(input);
  if (await db.user.findUnique({ where: { email: v.email } })) throw new ConflictError("An account with this email already exists");
  const u = await db.user.create({ data: { email: v.email, name: v.name, role: "PLATFORM_ADMIN", status: "INVITED", onboardedAt: new Date() } });
  const token = await issueToken(u.id, "ACCOUNT_INVITE");
  const url = `${env.appUrl}/invite/${token}?kind=account`;
  await sendEmail({ to: v.email, subject: "You're invited to administer Logixa", html: emailLayout("Activate your admin account", `${sa.name} invited you to join Logixa as a <b>Platform Admin</b> (approvals, moderation and support). Set your password to get started. We recommend turning on two-factor authentication right after.`, { label: "Activate account", url }) });
  await audit({ actorId: sa.id, action: "admin.platform_admin_invited", entityType: "User", entityId: u.id, meta: { email: v.email }, ip });
  return { userId: u.id, url };
}

export async function listPlatformAdmins(actor: Actor | null) {
  requireSuperAdmin(actor);
  return db.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN"] } }, orderBy: [{ role: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, email: true, role: true, status: true, lastLoginAt: true, mfaEnabledAt: true, createdAt: true } });
}

// ───────── Website content (FAQs, testimonials, home banner) ─────────


export async function upsertContent(actor: Actor | null, id: string | null, input: ContentInput) {
  const admin = requireAdmin(actor);
  const v = contentSchema.parse(input);
  const data = { ...v, author: v.author ?? null, authorRole: v.authorRole ?? null, audience: v.audience ?? null };
  if (id) {
    const r = await db.contentItem.updateMany({ where: { id }, data });
    if (!r.count) throw new NotFoundError("Content");
  } else id = (await db.contentItem.create({ data })).id;
  await audit({ actorId: admin.id, action: "content.saved", entityType: "ContentItem", entityId: id, meta: { kind: v.kind, title: v.title } });
  return id;
}

export async function deleteContent(actor: Actor | null, id: string, password: string) {
  const admin = requireAdmin(actor);
  await confirmPassword(admin, password);
  const r = await db.contentItem.deleteMany({ where: { id } });
  if (!r.count) throw new NotFoundError("Content");
  await audit({ actorId: admin.id, action: "content.deleted", entityType: "ContentItem", entityId: id });
}

/** Published content for the public website. */
export async function publicContent(kind: ContentKind, audience?: string) {
  return db.contentItem.findMany({ where: { kind, published: true, ...(audience ? { audience: { in: [audience, "GENERAL"] } } : {}) }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
}

// ───────── Contact Us ─────────


export async function submitContactMessage(input: ContactInput, ip?: string) {
  rateLimit(`contact:${ip ?? "na"}`, 5, 10 * 60_000);
  const { website: _hp, ...v } = contactSchema.parse(input);
  const m = await db.contactMessage.create({ data: v });
  const admins = await db.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
  await notify({ userIds: admins.map((a) => a.id), type: "contact.message", title: `Contact form: ${v.topic.toLowerCase()}`, body: `${v.name} (${v.email}): ${v.subject ? `${v.subject}. ` : ""}${v.message.slice(0, 200)}`, link: "/admin/messages", email: false });
  return m.id;
}

export async function setContactHandled(actor: Actor | null, id: string, handled: boolean) {
  const admin = requireAdmin(actor);
  const r = await db.contactMessage.updateMany({ where: { id }, data: { status: handled ? "HANDLED" : "NEW", handledAt: handled ? new Date() : null } });
  if (!r.count) throw new NotFoundError("Message");
  await audit({ actorId: admin.id, action: handled ? "contact.handled" : "contact.reopened", entityType: "ContactMessage", entityId: id });
}

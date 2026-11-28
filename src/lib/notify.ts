import "server-only";
import { db } from "./db";
import { env } from "./env";
import { emailLayout, escapeHtml, sendEmail } from "./email";

type NotifyInput = {
  userIds: string[];
  type: string;
  title: string;
  body?: string;
  link?: string;
  email?: boolean;
};

/**
 * Creates in-app notifications and (optionally) emails the recipients.
 * Called *after* the triggering transaction commits so a failed email never rolls back
 * business data; email failures are recorded in EmailOutbox rather than swallowed.
 */
export async function notify({ userIds, type, title, body, link, email = true }: NotifyInput) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await db.notification.createMany({ data: ids.map((userId) => ({ userId, type, title, body, link })) });
  if (!email) return;
  const users = await db.user.findMany({ where: { id: { in: ids }, status: { not: "SUSPENDED" } }, select: { email: true } });
  await Promise.all(
    users.map((u) =>
      sendEmail({
        to: u.email,
        subject: title,
        html: emailLayout(title, escapeHtml(body ?? ""), link ? { label: "Open Logixa", url: `${env.appUrl}${link}` } : undefined),
      }),
    ),
  );
}

/** All active members of an organization, optionally limited to some roles. */
export async function orgMemberIds(orgId: string, roles?: string[]) {
  const members = await db.orgMember.findMany({
    where: { orgId, ...(roles ? { role: { in: roles as never } } : {}), user: { status: "ACTIVE" } },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

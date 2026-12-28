import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { assetUrl } from "@/lib/storage";
import { getSetting } from "@/lib/services/settings";
import { profileCompletion } from "@/lib/services/student";
import { inboxUnreadCount } from "@/lib/services/inbox";
import { interviewsToScheduleCount } from "@/lib/services/recruitment-pace";
import { contactToAdd } from "@/lib/services/org";
import { AppShell } from "./shell";
import { ContactPrompt } from "./contact-prompt";
import type { Portal } from "./nav";

const ROLE_LABEL: Record<UserRole, string> = { SUPER_ADMIN: "Super Admin", PLATFORM_ADMIN: "Platform Admin", STUDENT: "Student", COMPANY: "Company", COLLEGE: "College" };

/**
 * The portals have no loading.tsx, on purpose. It would blank the page on every click, and in the production build (Next 15.5) a Suspense boundary around the
 * page leaves links that only change the query stuck: a stage tab, a filter tile or a calendar day
 * fetches the new page but never shows it.
 * PageProgress (in-page.tsx) shows that something is on its way instead.
 */
export async function PortalLayout({ role, portal, children }: { role: UserRole; portal: Portal; children: React.ReactNode }) {
  const actor = await requirePortal(role);
  const studentId = role === "STUDENT" ? actor.studentId : undefined;
  const [unread, avatarUrl, maintenance, profile, inbox, toSchedule, contact] = await Promise.all([
    db.notification.count({ where: { userId: actor.id, readAt: null } }),
    assetUrl(actor.avatarKey),
    getSetting("maintenanceBanner"),
    // Profile card in the student's account menu; a failure here must not break every page.
    studentId
      ? Promise.all([profileCompletion(studentId), db.studentProfile.findUnique({ where: { id: studentId }, select: { headline: true } })])
          .then(([c, p]) => ({ percent: c.percent, headline: p?.headline ?? null, href: "/student/profile" }))
          .catch(() => undefined)
      : undefined,
    // Unread conversations, shown in the sidebar on the recruiter's Inbox and the student's My applications; a failure here must not break every page either.
    portal === "student" || portal === "company" ? inboxUnreadCount(actor).catch(() => 0) : 0,
    // Interviews without a time yet, shown on the recruiter's Interviews in the same way.
    portal === "company" ? interviewsToScheduleCount(actor).catch(() => 0) : 0,
    // The HR contact or placement officer, until it is filled in.
    actor.org ? contactToAdd(actor).catch(() => null) : null,
  ]);
  // Pending organizations never get here: requirePortal sends them to /pending-approval.
  let banner: React.ReactNode = null;
  if (maintenance) banner = <>{banner}<div className="rounded-2xl bg-primary px-4 py-2.5 text-sm text-primary-foreground">{maintenance}</div></>;
  const roleLabel = actor.memberRole ? `${ROLE_LABEL[actor.role]} · ${actor.memberRole.replace("_", " ").toLowerCase()}` : ROLE_LABEL[actor.role];
  return (
    <AppShell portal={portal} unread={unread} badges={{ [portal === "student" ? "/student/applications" : `/${portal}/inbox`]: { count: inbox, label: "unread" }, "/company/interviews": { count: toSchedule, label: "to schedule" } }} banner={banner} user={{ name: actor.name, email: actor.email, avatarUrl, orgName: actor.org?.name, orgStatus: actor.org?.status, roleLabel, superAdmin: actor.role === "SUPER_ADMIN", profile }}>
      {children}
      {contact && <ContactPrompt type={contact.type} orgName={actor.org!.name} values={contact.values} />}
    </AppShell>
  );
}

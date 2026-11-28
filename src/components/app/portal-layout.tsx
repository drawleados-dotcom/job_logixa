import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { assetUrl } from "@/lib/storage";
import { getSetting } from "@/lib/services/settings";
import { AppShell } from "./shell";
import type { Portal } from "./nav";

const ROLE_LABEL: Record<UserRole, string> = { SUPER_ADMIN: "Super Admin", PLATFORM_ADMIN: "Platform Admin", STUDENT: "Student", COMPANY: "Company", COLLEGE: "College" };

export async function PortalLayout({ role, portal, children }: { role: UserRole; portal: Portal; children: React.ReactNode }) {
  const actor = await requirePortal(role);
  const [unread, avatarUrl, maintenance] = await Promise.all([
    db.notification.count({ where: { userId: actor.id, readAt: null } }),
    assetUrl(actor.avatarKey),
    getSetting("maintenanceBanner"),
  ]);
  let banner: React.ReactNode = null;
  if (actor.org?.status === "PENDING")
    banner = <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning">Your organization is <b>pending verification</b> by Logixa. You can set things up now; {actor.org.type === "COMPANY" ? "publishing jobs" : "some features"} unlock once verified.</div>;
  if (maintenance) banner = <>{banner}<div className="border-b bg-accent px-4 py-2 text-sm text-accent-foreground">{maintenance}</div></>;
  const roleLabel = actor.memberRole ? `${ROLE_LABEL[actor.role]} · ${actor.memberRole.replace("_", " ").toLowerCase()}` : ROLE_LABEL[actor.role];
  return (
    <AppShell portal={portal} unread={unread} banner={banner} user={{ name: actor.name, email: actor.email, avatarUrl, orgName: actor.org?.name, orgStatus: actor.org?.status, roleLabel, superAdmin: actor.role === "SUPER_ADMIN" }}>
      {children}
    </AppShell>
  );
}

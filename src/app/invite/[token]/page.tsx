import { db } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { getOrgInvite } from "@/lib/services/org";
import { InviteForm } from "./form";

export const metadata = { title: "Invitation" };

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { token } = await params;
  const kind = (await searchParams).kind === "org" ? "org" : "account";
  let title = "", subtitle = "", email = "", name = "";
  if (kind === "org") {
    const inv = await getOrgInvite(token);
    if (inv) { title = `Join ${inv.org.name}`; subtitle = `You've been invited as ${inv.role.replace("_", " ").toLowerCase()}.`; email = inv.email; }
  } else {
    const t = await db.verificationToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: { studentProfile: { include: { college: true } }, memberships: { include: { org: { select: { name: true } } }, take: 1 } } } } });
    if (t && t.type === "ACCOUNT_INVITE" && !t.usedAt && t.expiresAt > new Date()) {
      // Students added by a college, Platform Admins, and owners of companies / colleges a Super Admin imported.
      const org = t.user.memberships[0]?.org;
      title = t.user.role === "PLATFORM_ADMIN" ? "Activate your admin account" : t.user.role === "COMPANY" ? "Activate your company account" : t.user.role === "COLLEGE" ? "Activate your college account" : "Activate your student account";
      subtitle = t.user.studentProfile?.college ? `${t.user.studentProfile.college.name} has added you to Talentsphere.` : org ? `${org.name} has been set up on Talentsphere. Set a password, then check your profile.` : "Set a password to activate your account.";
      email = t.user.email; name = t.user.name;
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-md rounded-3xl border border-black/[0.05] bg-card p-6 shadow-sm">
        {!email ? (
          <div className="space-y-2"><h1 className="text-xl font-semibold">Invitation not valid</h1><p className="text-sm text-muted-foreground">This invitation link is invalid, already used, or expired. Ask for a new invitation.</p></div>
        ) : (
          <div className="space-y-5">
            <div><h1 className="text-xl font-semibold">{title}</h1><p className="text-sm text-muted-foreground">{subtitle}</p><p className="mt-1 text-sm">Email: <b>{email}</b></p></div>
            <InviteForm token={token} kind={kind} defaultName={name} />
          </div>
        )}
      </div>
    </div>
  );
}

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Actor } from "@/lib/auth/actor";
import { signInPath } from "@/lib/auth/portal-paths";
import { assetUrl } from "@/lib/storage";
import { PageHeader } from "./page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
import { ActionButton } from "./action-button";
import { AvatarCropUpload } from "./avatar-crop-upload";
import { signOutEverywhereAction, revokeSessionAction, signOutOtherSessionsAction } from "@/server/actions/auth";
import { MfaSettings, PhoneVerification } from "./security-forms";
import { firebaseWebConfig } from "@/lib/firebase/config";
import { readSessionCookie } from "@/lib/auth/current";
import { sha256 } from "@/lib/crypto";
import { isAdminRole } from "@/lib/permissions";
import { AccountForm, PasswordForm, PrivacyForm, RequisitionForm } from "./settings-forms";
import { getRequisitionSettings, previewNextRequisitionId, requisitionYearOptions } from "@/lib/services/requisition";
import { SettingsPanel, SettingsTabs } from "./settings-tabs";
import { AuditSection, BillingSection, BrandingSection, loadCompanySettings, NotificationsSection, RolesSection, SlaSection } from "./company-settings";
import { OrgProfileContent } from "./org-profile";
import { TeamContent } from "./team";
import { formatDateTime } from "@/lib/utils";
import { enabledProviders, isOAuthProvider, type OAuthProvider } from "@/lib/auth/oauth";
import { SignInMethods } from "./sign-in-methods";

export async function SettingsPage({ actor }: { actor: Actor }) {
  const current = await readSessionCookie();
  const currentHash = current ? sha256(current) : null;
  const [avatar, sessions, student, identities] = await Promise.all([
    assetUrl(actor.avatarKey),
    db.session.findMany({ where: { userId: actor.id, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, take: 10 }),
    actor.studentId ? db.studentProfile.findUnique({ where: { id: actor.studentId }, select: { shareWithCollege: true, openToRecruiters: true } }) : null,
    db.authIdentity.findMany({ where: { userId: actor.id }, select: { provider: true, email: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const companyId = actor.org?.type === "COMPANY" ? actor.org.id : null;
  const [requisition, nextRequisitionId] = companyId ? await Promise.all([getRequisitionSettings(companyId), previewNextRequisitionId(companyId)]) : [null, null];
  const providers = enabledProviders();
  const connected = identities.filter((i): i is { provider: OAuthProvider; email: string | null } => isOAuthProvider(i.provider));
  const company = !!requisition;
  const tabs = [{ value: "account", label: "Account" }, { value: "security", label: "Security" }, ];
  const companyData = company ? await loadCompanySettings(actor) : null;
  // Employers have no Account tab: their settings open on Company Details.
  if (companyData) {
    tabs.splice(0, tabs.length,
      { value: "company", label: "Company Details" }, { value: "team", label: "Team Members" }, { value: "roles", label: "Roles & Permissions" },
      { value: "notifications", label: "Notifications" }, { value: "sla", label: "Recruitment SLAs" }, ...(companyData.isAdmin ? [{ value: "billing", label: "Billing & Plans" }] : []),
      { value: "security", label: "Security & Audit" }, { value: "branding", label: "Profile & Branding" });
  }
  const passwordCard = env.authProvider === "local" && <Card><CardHeader><CardTitle>{actor.hasPassword ? "Change password" : "Set a password"}</CardTitle></CardHeader><CardContent><PasswordForm hasPassword={actor.hasPassword} /></CardContent></Card>;
  // Administrators sign in with a password only (at /admin), so they have no social sign-in methods.
  const signInCard = env.authProvider === "local" && !isAdminRole(actor.role) && (providers.length > 0 || connected.length > 0) && (
    <Card id="sign-in-methods"><CardHeader><CardTitle>Sign-in methods</CardTitle><CardDescription>Sign in with a connected account instead of typing your password.</CardDescription></CardHeader>
      <CardContent><SignInMethods providers={providers} connected={connected} hasPassword={actor.hasPassword} /></CardContent></Card>
  );
  const twoFactorCard = env.authProvider === "local" && (
    <Card id="two-factor"><CardHeader><CardTitle>Two-factor authentication</CardTitle><CardDescription>{isAdminRole(actor.role) || actor.memberRole === "OWNER" ? "Strongly recommended for privileged accounts." : "Optional extra protection for your account."}</CardDescription></CardHeader><CardContent><MfaSettings enabled={actor.mfaEnabled} hasPassword={actor.hasPassword} /></CardContent></Card>
  );
  const sessionsCard = (
    <Card id="sessions"><CardHeader><CardTitle>Active sessions</CardTitle><CardDescription>Devices signed in to your account.</CardDescription></CardHeader><CardContent className="space-y-3">
      {sessions.length === 0 ? <p className="text-sm text-muted-foreground">Sessions are managed by Supabase Auth.</p> : (
        <ul className="space-y-2 text-sm">{sessions.map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-2 rounded-xl border p-2">
            <div className="min-w-0"><div className="truncate">{s.userAgent ?? "Unknown device"}</div><div className="text-xs text-muted-foreground">{s.ip ?? "—"} · signed in {formatDateTime(s.createdAt)}</div></div>
            {s.tokenHash === currentHash ? <span className="shrink-0 rounded bg-success/15 px-2 py-0.5 text-xs font-medium text-success">This device</span> : <ActionButton size="sm" variant="ghost" action={revokeSessionAction.bind(null, s.id)}>Sign out</ActionButton>}
          </li>
        ))}</ul>
      )}
      <div className="flex flex-wrap gap-2">
        <ActionButton variant="outline" action={signOutOtherSessionsAction}>Sign out other devices</ActionButton>
        <ActionButton variant="outline" confirm="Sign out of all devices (including this one)?" action={signOutEverywhereAction} redirectTo={signInPath(actor.role)}>Sign out everywhere</ActionButton>
      </div>
    </CardContent></Card>
  );

  return (
    <>
      <PageHeader title="Settings" compact={actor.role === "STUDENT"} description={actor.email} />
      <SettingsTabs tabs={tabs}>
        {/* Account: who you are and how to reach you */}
        {!companyData && <SettingsPanel value="account" className="grid items-start gap-6 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your photo and the name others see.</CardDescription></CardHeader><CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={actor.name} src={avatar} className="h-16 w-16 text-lg" />
              <AvatarCropUpload currentImageUrl={avatar} className="w-fit">Choose and position photo</AvatarCropUpload>
            </div>
            <AccountForm name={actor.name} />
          </CardContent></Card>
          <div className="flex flex-col gap-6">
            <Card id="mobile"><CardHeader><CardTitle>Mobile number</CardTitle><CardDescription>Used for verification codes and important alerts.</CardDescription></CardHeader><CardContent><PhoneVerification phone={actor.phone} verified={actor.phoneVerified} firebase={firebaseWebConfig()} /></CardContent></Card>
            {student && <Card id="privacy"><CardHeader><CardTitle>Privacy & consent</CardTitle><CardDescription>Control who can see your profile data. Employers always see the profile and resume you submit with an application.</CardDescription></CardHeader><CardContent><PrivacyForm {...student} /></CardContent></Card>}
          </div>
        </SettingsPanel>}

        {/* Security: signing in and the devices that are signed in */}
        <SettingsPanel value="security" className="grid items-start gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">{passwordCard}{signInCard}</div>
          <div className="flex flex-col gap-6">{twoFactorCard}{sessionsCard}</div>
          {companyData?.isAdmin && <AuditSection data={companyData} />}
        </SettingsPanel>

        {/* Company: settings that apply to the whole company */}
        {companyData && requisition && (<>
          <SettingsPanel value="company" className="space-y-6">
            <OrgProfileContent actor={actor} />
            <Card id="requisition-id" className="max-w-3xl"><CardHeader><CardTitle>Requisition ID</CardTitle><CardDescription>New jobs get an ID automatically, like {nextRequisitionId}.</CardDescription></CardHeader>
              <CardContent><RequisitionForm prefix={requisition.prefix} year={requisition.year} years={[...new Set([requisition.year, ...requisitionYearOptions()])].sort()} nextId={nextRequisitionId!} canEdit={actor.memberRole === "OWNER" || actor.memberRole === "ADMIN"} /></CardContent></Card>
          </SettingsPanel>
          <SettingsPanel value="team"><TeamContent actor={actor} /></SettingsPanel>
          <SettingsPanel value="roles"><RolesSection data={companyData} /></SettingsPanel>
          <SettingsPanel value="notifications"><NotificationsSection data={companyData} /></SettingsPanel>
          <SettingsPanel value="sla"><SlaSection data={companyData} actor={actor} /></SettingsPanel>
          {companyData.isAdmin && <SettingsPanel value="billing"><BillingSection data={companyData} /></SettingsPanel>}
          <SettingsPanel value="branding"><BrandingSection data={companyData} /></SettingsPanel>
        </>)}
      </SettingsTabs>
    </>
  );
}

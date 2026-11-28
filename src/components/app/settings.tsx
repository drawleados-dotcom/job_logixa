import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Actor } from "@/lib/auth/actor";
import { assetUrl } from "@/lib/storage";
import { PageHeader } from "./page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadForm, ActionButton } from "./action-button";
import { uploadAvatarAction, signOutEverywhereAction } from "@/server/actions/auth";
import { AccountForm, PasswordForm, PrivacyForm } from "./settings-forms";
import { formatDateTime } from "@/lib/utils";

export async function SettingsPage({ actor }: { actor: Actor }) {
  const [avatar, sessions, student] = await Promise.all([
    assetUrl(actor.avatarKey),
    db.session.findMany({ where: { userId: actor.id, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, take: 10 }),
    actor.studentId ? db.studentProfile.findUnique({ where: { id: actor.studentId }, select: { shareWithCollege: true, openToRecruiters: true } }) : null,
  ]);
  return (
    <>
      <PageHeader title="Account settings" description={actor.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={actor.name} src={avatar} className="h-16 w-16 text-lg" />
            <UploadForm action={uploadAvatarAction} success="Profile picture updated" className="flex flex-1 flex-col gap-2 sm:flex-row">
              <Input type="file" name="file" accept=".png,.jpg,.jpeg,.webp" required />
              <Button type="submit" variant="outline">Upload</Button>
            </UploadForm>
          </div>
          <AccountForm name={actor.name} />
        </CardContent></Card>
        {env.authProvider === "local" && <Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardContent><PasswordForm /></CardContent></Card>}
        {student && <Card><CardHeader><CardTitle>Privacy & consent</CardTitle><CardDescription>Control who can see your profile data. Employers always see the profile and resume you submit with an application.</CardDescription></CardHeader><CardContent><PrivacyForm {...student} /></CardContent></Card>}
        <Card><CardHeader><CardTitle>Active sessions</CardTitle></CardHeader><CardContent className="space-y-3">
          {sessions.length === 0 ? <p className="text-sm text-muted-foreground">Sessions are managed by Supabase Auth.</p> : (
            <ul className="space-y-2 text-sm">{sessions.map((s) => <li key={s.id} className="rounded-md border p-2"><div className="truncate">{s.userAgent ?? "Unknown device"}</div><div className="text-xs text-muted-foreground">{s.ip ?? "—"} · signed in {formatDateTime(s.createdAt)}</div></li>)}</ul>
          )}
          <ActionButton variant="outline" confirm="Sign out of all devices (including this one)?" action={signOutEverywhereAction} redirectTo="/login">Sign out everywhere</ActionButton>
        </CardContent></Card>
      </div>
    </>
  );
}

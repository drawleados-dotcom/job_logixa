import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { Logo } from "@/components/brand/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MfaSettings, PhoneVerification } from "@/components/app/security-forms";
import { firebaseWebConfig } from "@/lib/firebase/config";

export const metadata: Metadata = { title: "Account security" };
export const dynamic = "force-dynamic";

/** Stand-alone security page (outside the portals) so admins can enrol in 2FA when it is mandatory. */
export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ required?: string }> }) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  const { required } = await searchParams;
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <Logo />
        {required && !actor.mfaEnabled && (
          <div className="flex gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
            <ShieldAlert className="h-5 w-5 shrink-0 text-warning" />
            <p>Two-factor authentication is required for administrator accounts. Set it up to continue to the admin portal.</p>
          </div>
        )}
        <Card>
          <CardHeader><CardTitle>Two-factor authentication</CardTitle><CardDescription>{actor.email}</CardDescription></CardHeader>
          <CardContent><MfaSettings enabled={actor.mfaEnabled} hasPassword={actor.hasPassword} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Mobile number</CardTitle></CardHeader>
          <CardContent><PhoneVerification phone={actor.phone} verified={actor.phoneVerified} firebase={firebaseWebConfig()} /></CardContent>
        </Card>
        <Link href={PORTAL_HOME[actor.role]} className="inline-block text-sm text-primary hover:underline">← Back to my dashboard</Link>
      </div>
    </div>
  );
}

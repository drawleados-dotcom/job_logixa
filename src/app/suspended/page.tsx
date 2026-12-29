import { getActor } from "@/lib/auth/current";
import { logoutAction } from "@/server/actions/common";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Account Suspended" };

export default async function SuspendedPage() {
  const actor = await getActor();
  const reason = actor?.status === "SUSPENDED" ? "Your account has been suspended." : actor?.org?.status === "REJECTED" ? `${actor.org.name}'s verification was rejected.` : `${actor?.org?.name ?? "Your organization"} is currently suspended.`;
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md space-y-4 rounded-3xl border border-black/[0.05] bg-card p-6 text-center">
        <h1 className="text-xl font-semibold">Access restricted</h1>
        <p className="text-sm text-muted-foreground">{reason} Please contact Talentsphere support at support@logixa.local.</p>
        <form action={logoutAction}><Button type="submit" variant="outline">Sign out</Button></form>
      </div>
    </div>
  );
}

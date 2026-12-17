import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Hourglass } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { signInPath } from "@/lib/auth/portal-paths";
import { SITE_BRAND } from "@/lib/brand";
import { logoutAction } from "@/server/actions/common";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Waiting for approval" };
export const dynamic = "force-dynamic";

/**
 * Where a company or college waits after onboarding until an admin approves it (requirePortal sends
 * pending organizations here). Approval emails the organization; "Check again" opens the portal once it is.
 */
export default async function PendingApprovalPage() {
  const actor = await getActor();
  if (!actor) redirect(signInPath());
  if (!actor.org || actor.org.status !== "PENDING") redirect(PORTAL_HOME[actor.role]);
  if (!actor.onboarded) redirect("/onboarding");
  const kind = actor.org.type === "COMPANY" ? "company" : "college";
  const steps = [
    { label: "Account created", done: true },
    { label: `${kind === "company" ? "Company" : "College"} details submitted`, done: true },
    { label: `Approval by the ${SITE_BRAND.name} team`, done: false },
  ];
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted/30 p-6">
      <Logo brand="site" href={null} />
      <div className="w-full max-w-lg space-y-6 rounded-3xl border border-black/[0.05] bg-card p-8 shadow-sm">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-warning/10 text-warning"><Hourglass className="h-7 w-7" /></span>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-medium tracking-tight">Waiting for admin approval</h1>
          <p className="text-sm text-muted-foreground">
            Thanks, {actor.name}. <b className="text-foreground">{actor.org.name}</b> has been sent to the {SITE_BRAND.name} team for review.
            Your {kind} portal opens once an admin approves it. We&apos;ll email you at <b className="text-foreground">{actor.email}</b> when it&apos;s done.
          </p>
        </div>
        <ol className="space-y-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span className={s.done ? "flex h-7 w-7 items-center justify-center rounded-full bg-brand-teal text-white" : "flex h-7 w-7 items-center justify-center rounded-full bg-warning/15 text-warning"}>
                {s.done ? <Check className="h-4 w-4" /> : <Hourglass className="h-3.5 w-3.5" />}
              </span>
              <span className={s.done ? "" : "font-medium"}>{s.label}{!s.done && <span className="ml-2 text-xs font-normal text-warning">In review</span>}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild className="flex-1"><Link href={PORTAL_HOME[actor.role]}>Check again</Link></Button>
          <form action={logoutAction} className="flex-1"><Button type="submit" variant="outline" className="w-full">Sign out</Button></form>
        </div>
      </div>
    </div>
  );
}

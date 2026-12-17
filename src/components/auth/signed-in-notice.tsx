import Link from "next/link";
import type { UserRole } from "@prisma/client";
import { PORTAL_HOME, type Actor } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";

const KIND: Record<UserRole, string> = { STUDENT: "student", COMPANY: "employer", COLLEGE: "college", SUPER_ADMIN: "admin", PLATFORM_ADMIN: "admin" };

/**
 * On a sign-in or sign-up page for another kind of account than the one signed in (a student on the
 * employer sign-in): who is signed in, that going on switches accounts, and the way back to their portal.
 */
export function SignedInNotice({ actor, action }: { actor: Actor; action: "sign in" | "sign up" }) {
  const kind = KIND[actor.role];
  const home = actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding";
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p>
        You&apos;re signed in as <b>{actor.name}</b> ({kind} account).{" "}
        <span className="text-muted-foreground">{action === "sign in" ? "Signing in below" : "Creating an account below"} signs you out of it.</span>
      </p>
      <Link href={home} className="shrink-0 font-medium text-primary hover:underline">Back to my {kind} dashboard</Link>
    </div>
  );
}

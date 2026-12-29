import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { CompanyProfileForm } from "@/components/forms/company-profile-form";
import { CollegeProfileForm } from "@/components/forms/college-profile-form";
import { Logo } from "@/components/brand/logo";
import { isAdminRole } from "@/lib/permissions";

export const metadata = { title: "Onboarding" };

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  // Students have no onboarding step: they fill in their profile instead.
  if (actor.role === "STUDENT") redirect("/student/profile");
  if (actor.onboarded || isAdminRole(actor.role)) redirect(PORTAL_HOME[actor.role]);

  let body: React.ReactNode;
  if (actor.role === "COMPANY") {
    const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id } });
    body = <CompanyProfileForm org={org} onboarding />;
  } else {
    const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id } });
    body = <CollegeProfileForm org={org} onboarding />;
  }
  const titles = { COMPANY: "Tell us about your company", COLLEGE: "Set up your institution" } as const;
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6"><Logo href={null} /></div>
        <h1 className="text-2xl font-semibold">{titles[actor.role as keyof typeof titles]}</h1>
        <p className="mb-6 text-sm text-muted-foreground">{actor.org?.status === "PENDING" ? "One step, then we send it to our team for approval." : "One step."} You can edit everything later.</p>
        <div className="rounded-3xl border border-black/[0.05] bg-card p-6 shadow-sm">{body}</div>
      </div>
    </div>
  );
}

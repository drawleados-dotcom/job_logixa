import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { StudentOnboarding } from "./student-form";
import { CompanyProfileForm } from "@/components/forms/company-profile-form";
import { CollegeProfileForm } from "@/components/forms/college-profile-form";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.onboarded || actor.role === "SUPER_ADMIN") redirect(PORTAL_HOME[actor.role]);

  let body: React.ReactNode;
  if (actor.role === "STUDENT") {
    const colleges = await db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true, city: true, departments: { select: { id: true, name: true, code: true }, orderBy: { name: "asc" } } }, orderBy: { name: "asc" } });
    body = <StudentOnboarding colleges={colleges} />;
  } else if (actor.role === "COMPANY") {
    const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id } });
    body = <CompanyProfileForm org={org} onboarding />;
  } else {
    const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id } });
    body = <CollegeProfileForm org={org} onboarding />;
  }
  const titles = { STUDENT: "Set up your student profile", COMPANY: "Tell us about your company", COLLEGE: "Set up your institution" } as const;
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center gap-2 font-bold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">J</span> JOB OS</div>
        <h1 className="text-2xl font-semibold">{titles[actor.role as keyof typeof titles]}</h1>
        <p className="mb-6 text-sm text-muted-foreground">Step 1 of 1 · You can edit everything later.</p>
        <div className="rounded-xl border bg-card p-6 shadow-sm">{body}</div>
      </div>
    </div>
  );
}

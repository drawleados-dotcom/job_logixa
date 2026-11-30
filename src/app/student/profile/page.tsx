import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { profileCompletion } from "@/lib/services/student";
import { PageHeader } from "@/components/app/page";
import { Progress } from "@/components/ui/misc";
import { ProfileTabs } from "./tabs";
import { getAllSettings } from "@/lib/services/settings";
import { privateUrl } from "@/lib/storage";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await getActor();
  const { tab } = await searchParams;
  // Preferences moved out of the profile to their own page.
  if (tab === "preferences") redirect("/student/preferences");
  const [profile, colleges, completion, settings, docs] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({
      where: { id: actor!.studentId! },
      include: { educations: { orderBy: { endYear: "desc" } }, experiences: { orderBy: { startDate: "desc" } }, certifications: true, achievements: true, college: true },
    }),
    db.organization.findMany({
      where: { type: "COLLEGE", status: "VERIFIED" },
      select: { id: true, name: true, departments: { select: { id: true, name: true, code: true, courses: { select: { id: true, name: true } } }, orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
    }),
    profileCompletion(actor!.studentId!),
    getAllSettings(),
    db.studentDocument.findMany({ where: { studentId: actor!.studentId! }, orderBy: { createdAt: "desc" } }),
  ]);
  const documents = await Promise.all(docs.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) })));
  return (
    <>
      <PageHeader title="My Profile" description="Recruiters see this profile when you apply. Keep it complete and current." />
      <div className="mb-6 flex items-center gap-4 rounded-xl border bg-card p-4">
        <div className="text-sm font-medium">Profile {completion.percent}% complete</div>
        <Progress value={completion.percent} className="max-w-sm" />
      </div>
      {completion.missing.length > 0 && <p className="-mt-4 mb-6 text-xs text-muted-foreground">Still missing: {completion.missing.join(", ")}</p>}
      <ProfileTabs profile={JSON.parse(JSON.stringify({ ...profile, userPhone: actor!.phone, phoneVerified: actor!.phoneVerified }))} colleges={colleges} initialTab={tab ?? "personal"} degrees={settings.masterDegrees} branches={settings.masterBranches} documents={JSON.parse(JSON.stringify(documents))} />
    </>
  );
}

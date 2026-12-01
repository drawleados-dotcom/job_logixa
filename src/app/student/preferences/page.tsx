import { getActor } from "@/lib/auth/current";
import { getJobPreferences } from "@/lib/services/jobs";
import { PageHeader } from "@/components/app/page";
import { PreferencesForm } from "./preferences-form";

export default async function JobPreferencesPage() {
  const { student: s, matching, suggestions } = await getJobPreferences(await getActor());
  return (
    <>
      <PageHeader title="Job Preferences" description="Tell us what you're looking for. Find Jobs uses this to recommend the jobs that fit you." />
      <PreferencesForm
        matching={matching}
        suggestions={suggestions}
        prefs={{
          preferredRoles: s.preferredRoles, preferredLocations: s.preferredLocations, skills: s.skills,
          preferredWorkModes: s.preferredWorkModes, preferredJobTypes: s.preferredJobTypes ?? [],
          totalExperienceYears: s.totalExperienceYears, expectedSalaryMin: s.expectedSalaryMin, expectedSalaryMax: s.expectedSalaryMax,
          availability: s.availability, availableFrom: s.availableFrom?.toISOString() ?? null,
        }}
      />
    </>
  );
}

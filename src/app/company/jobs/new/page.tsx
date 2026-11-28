import { getActor } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { JobForm } from "@/components/forms/job-form";
import { jobFormOptions } from "../options";

export default async function NewJob({ searchParams }: { searchParams: Promise<{ driveId?: string }> }) {
  const actor = await getActor();
  const { colleges, drives, degrees, approvalRequired } = await jobFormOptions(actor!.org!.id);
  return (
    <>
      <PageHeader title="New job" back={{ href: "/company/jobs", label: "Jobs" }} description={actor!.org!.status !== "VERIFIED" ? "You can save drafts now; publishing unlocks after verification." : undefined} />
      <JobForm colleges={colleges} drives={drives} degrees={degrees} approvalRequired={approvalRequired} defaultDriveId={(await searchParams).driveId} />
    </>
  );
}

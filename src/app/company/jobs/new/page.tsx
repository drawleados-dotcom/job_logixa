import { requirePortal } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { JobForm } from "@/components/forms/job-form";
import { jobFormOptions } from "../options";
import { previewNextRequisitionId } from "@/lib/services/requisition";

export const metadata = { title: "New Job" };

export default async function NewJob({ searchParams }: { searchParams: Promise<{ driveId?: string }> }) {
  const actor = await requirePortal("COMPANY");
  const [{ colleges, drives, degrees, approvalRequired }, requisitionPreview] = await Promise.all([jobFormOptions(actor!.org!.id), previewNextRequisitionId(actor!.org!.id)]);
  return (
    <>
      <PageHeader title="New job" back={{ href: "/company/jobs", label: "Jobs" }} description={actor!.org!.status !== "VERIFIED" ? "You can save drafts now; publishing unlocks after verification." : undefined} />
      <JobForm colleges={colleges} drives={drives} degrees={degrees} approvalRequired={approvalRequired} requisitionPreview={requisitionPreview} defaultDriveId={(await searchParams).driveId} />
    </>
  );
}

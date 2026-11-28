import { getActor } from "@/lib/auth/current";
import { PageHeader, FilterBar, FilterSelect } from "@/components/app/page";
import { InternshipList } from "@/components/app/internship-list";
import { humanize } from "@/lib/utils";

export default async function CompanyInterns({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return (
    <>
      <PageHeader title="Interns" description="Track progress, mentor feedback and completion for your interns." />
      <FilterBar action="/company/internships"><FilterSelect label="Status" name="status" defaultValue={status} options={["PENDING_APPROVAL", "APPROVED", "ONGOING", "COMPLETED", "TERMINATED"].map((v) => ({ value: v, label: humanize(v) }))} /></FilterBar>
      <InternshipList actor={(await getActor())!} side="company" status={status} />
    </>
  );
}

import { requirePortal } from "@/lib/auth/current";
import JobDetail from "../../jobs/[id]/page";

/** An internship's details: the job details page, which names and links it as an internship. */
export default async function InternshipDetail(props: React.ComponentProps<typeof JobDetail>) {
  await requirePortal("STUDENT");
  return <JobDetail {...props} />;
}

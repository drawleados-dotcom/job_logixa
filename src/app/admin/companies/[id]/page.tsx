import { requirePortal } from "@/lib/auth/current";
import { OrgDetail } from "../../organizations/org-detail";

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePortal("SUPER_ADMIN");
  return <OrgDetail type="COMPANY" params={params} />;
}

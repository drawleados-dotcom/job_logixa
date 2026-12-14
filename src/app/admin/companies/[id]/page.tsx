import { OrgDetail } from "../../organizations/org-detail";

export default function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  return <OrgDetail type="COMPANY" params={params} />;
}

import { OrgDetail } from "../../organizations/org-detail";

export default function CollegePage({ params }: { params: Promise<{ id: string }> }) {
  return <OrgDetail type="COLLEGE" params={params} />;
}

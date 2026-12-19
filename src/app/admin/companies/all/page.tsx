import { OrgList } from "../../organizations/org-list";

export default function CompaniesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <OrgList type="COMPANY" searchParams={searchParams} />;
}

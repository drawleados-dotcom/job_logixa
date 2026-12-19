import { OrgList } from "../../organizations/org-list";

export default function CollegesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <OrgList type="COLLEGE" searchParams={searchParams} />;
}

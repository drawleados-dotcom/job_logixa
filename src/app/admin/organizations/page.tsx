import { OrgList } from "./org-list";

/** Companies and colleges together. Not in the sidebar: the overview's pending-verification links open it. */
export default function OrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <OrgList searchParams={searchParams} />;
}

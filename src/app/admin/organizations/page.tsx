import { requirePortal } from "@/lib/auth/current";
import { OrgList } from "./org-list";

/** Companies and colleges together. Not in the sidebar: the overview's pending-verification links open it. */
export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  return <OrgList searchParams={searchParams} />;
}

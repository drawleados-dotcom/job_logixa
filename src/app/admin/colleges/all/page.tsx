import { requirePortal } from "@/lib/auth/current";
import { OrgList } from "../../organizations/org-list";

export default async function CollegesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  return <OrgList type="COLLEGE" searchParams={searchParams} />;
}

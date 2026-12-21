import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader } from "@/components/app/page";
import { PARTNERSHIP_STAGES } from "@/lib/constants";
import { PartnershipBoard, PartnershipDialog } from "./board";

export default async function Partnerships() {
  const actor = await requirePortal("COLLEGE");
  const [items, companies] = await Promise.all([
    db.partnership.findMany({ where: { collegeId: actor!.org!.id }, orderBy: { updatedAt: "desc" } }),
    db.organization.findMany({ where: { type: "COMPANY", status: "VERIFIED" }, select: { id: true, name: true, industry: true }, orderBy: { name: "asc" } }),
  ]);
  const withUrls = await Promise.all(items.map(async (p) => ({ ...p, mouUrl: p.mouKey ? await privateUrl(p.mouKey, `mou-${p.companyName}.pdf`) : null })));
  return (
    <>
      <PageHeader title="Company partnerships" description="Prospect → Contacted → Meeting → Discussion → MoU pending → Active partner." actions={<PartnershipDialog companies={companies} />} />
      <PartnershipBoard items={JSON.parse(JSON.stringify(withUrls))} stages={PARTNERSHIP_STAGES} companies={companies} />
    </>
  );
}

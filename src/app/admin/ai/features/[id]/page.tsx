import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { aiOverview } from "@/lib/services/admin-overview";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent } from "@/components/ui/card";
import { aiFeatures } from "../features";
import { FeatureBadges, FeatureDetails } from "../parts";

/** One automated feature on a page of its own, opened from its row in the AI Control Center. */
export default async function AiFeature({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("SUPER_ADMIN");
  const { id } = await params;
  const a = await aiOverview(actor);
  const feature = aiFeatures(a).find((f) => f.id === id);
  if (!feature) notFound();
  return (
    <>
      <PageHeader title={feature.name} back={{ href: "/admin/ai", label: "AI Control Center" }} description={feature.what} actions={<FeatureBadges feature={feature} overview={a} canSwitch={actor?.role === "SUPER_ADMIN"} />} />
      <Card>
        <CardContent className="pt-6"><FeatureDetails feature={feature} overview={a} canSwitch={actor?.role === "SUPER_ADMIN"} /></CardContent>
      </Card>
    </>
  );
}

import { requirePortal } from "@/lib/auth/current";
import { aiOverview } from "@/lib/services/admin-overview";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { aiFeatures } from "./features";
import { FeatureBadges, FeatureDetails } from "./parts";

export default async function AiFeatures() {
  const actor = await requirePortal("SUPER_ADMIN");
  const a = await aiOverview(actor);
  return (
    <>
      <PageHeader title="AI features" back={{ href: "/admin/ai", label: "AI Control Center" }} description="How each automated feature works. The ones marked Rules follow fixed, explainable rules; only the one marked AI model uses an AI model." />
      <div className="grid gap-5 lg:grid-cols-2">
        {aiFeatures(a).map((f) => (
          <Card key={f.id} id={f.id} className="scroll-mt-24">
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
              <div className="min-w-0 flex-[1_1_12rem]"><CardTitle>{f.name}</CardTitle><CardDescription className="mt-1">{f.what}</CardDescription></div>
              <FeatureBadges feature={f} overview={a} canSwitch={actor?.role === "SUPER_ADMIN"} />
            </CardHeader>
            <CardContent><FeatureDetails feature={f} overview={a} canSwitch={actor?.role === "SUPER_ADMIN"} /></CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

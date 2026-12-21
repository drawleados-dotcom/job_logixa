import { requirePortal } from "@/lib/auth/current";
import { platformNotes } from "@/lib/services/admin-overview";
import { PageHeader } from "@/components/app/page";
import { RowsCard } from "@/components/app/admin-section";

export default async function PlatformAlerts() {
  const { alerts } = await platformNotes(await requirePortal("SUPER_ADMIN"));
  return (
    <>
      <PageHeader title="Platform Alerts" back={{ href: "/admin", label: "Command Center" }} description="Problems on the platform that need someone's attention. An alert goes away once the matter is settled." />
      <RowsCard rows={alerts} empty="Nothing needs attention." />
    </>
  );
}

import { requirePortal } from "@/lib/auth/current";
import { platformNotes } from "@/lib/services/admin-overview";
import { PageHeader } from "@/components/app/page";
import { RowsCard } from "@/components/app/admin-section";

export default async function Alerts() {
  const { alerts, suggestions } = await platformNotes(await requirePortal("SUPER_ADMIN"));
  return (
    <>
      <PageHeader title="Alerts & suggestions" back={{ href: "/admin", label: "Command Center" }} description="Worked out from live data each time you open this page. An entry goes away once the matter is settled." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <RowsCard title="Platform alerts" description="These need someone's attention." rows={alerts} empty="Nothing needs attention." />
        <RowsCard id="suggestions" title="Suggestions" description="Not urgent, but they keep the platform tidy." rows={suggestions} empty="No suggestions right now." />
      </div>
    </>
  );
}

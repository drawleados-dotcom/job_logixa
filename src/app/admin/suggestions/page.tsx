import { requirePortal } from "@/lib/auth/current";
import { platformNotes } from "@/lib/services/admin-overview";
import { PageHeader } from "@/components/app/page";
import { RowsCard } from "@/components/app/admin-section";

export default async function SmartSuggestions() {
  const { suggestions } = await platformNotes(await requirePortal("SUPER_ADMIN"));
  return (
    <>
      <PageHeader title="Smart Suggestions" back={{ href: "/admin", label: "Command Center" }} description="Not urgent, but they keep the platform tidy. A suggestion goes away once it is done." />
      <RowsCard rows={suggestions} empty="No suggestions right now." />
    </>
  );
}

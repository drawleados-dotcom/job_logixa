import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PLACEMENT_ROLES } from "@/lib/permissions";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PolicyForm } from "./form";

export default async function PlacementPolicyPage() {
  const actor = await requirePortal("COLLEGE");
  const org = await db.organization.findUniqueOrThrow({ where: { id: actor!.org!.id }, select: { placementPolicy: true } });
  const canEdit = PLACEMENT_ROLES.includes(actor!.memberRole!);
  return (
    <>
      <PageHeader title="Placement policy" description="Rules for your own verified students. Talentsphere enforces them when students register for drives, apply to jobs and accept offers. Platform-wide rules still apply." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card><CardHeader><CardTitle>Rules</CardTitle></CardHeader><CardContent><PolicyForm policy={JSON.parse(JSON.stringify(org.placementPolicy ?? {}))} disabled={!canEdit} /></CardContent></Card>
        <Card className="h-fit"><CardHeader><CardTitle>How the rules apply</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">
          <p><b className="text-foreground">Multiple offers:</b> students can accept at most this many full-time offers. Internships don&apos;t count.</p>
          <p><b className="text-foreground">One job per student:</b> once placed, a student can only apply to jobs paying at least the dream-offer threshold (annual CTC). Leave the threshold empty to block all further applications.</p>
          <p><b className="text-foreground">Drive eligibility:</b> the minimum CGPA and maximum backlogs are added to every drive&apos;s own criteria.</p>
          <p>Every change is recorded in the audit log.</p>
        </CardContent></Card>
      </div>
    </>
  );
}

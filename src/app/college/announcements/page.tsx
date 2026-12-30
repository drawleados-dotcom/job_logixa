import { Megaphone } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { collegeOptions } from "@/lib/services/college";
import { listCollegeAnnouncements } from "@/lib/services/announcements";
import { PLACEMENT_ROLES } from "@/lib/permissions";
import { PageHeader, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { deleteAnnouncementAction } from "@/server/actions/college";
import { timeAgo } from "@/lib/utils";
import { AnnouncementForm } from "./form";

export default async function CollegeAnnouncements() {
  const actor = await requirePortal("COLLEGE");
  const [items, opts] = await Promise.all([listCollegeAnnouncements(actor), collegeOptions(actor!.org!.id)]);
  const canPost = PLACEMENT_ROLES.includes(actor!.memberRole!);
  const deptName = new Map(opts.departments.map((d) => [d.id, d.code]));
  return (
    <>
      <PageHeader title="Announcements" description="Placement notices for your verified students — shown on their dashboard and sent as in-app notifications." />
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        {canPost && <Card className="h-fit"><CardHeader><CardTitle>New announcement</CardTitle></CardHeader><CardContent><AnnouncementForm departments={opts.departments.map((d) => ({ id: d.id, label: `${d.name} (${d.code})` }))} /></CardContent></Card>}
        <div className="space-y-3">
          {items.length === 0 ? <EmptyState icon={Megaphone} title="No announcements yet" description="Announce drive schedules, document deadlines or interview instructions to your students." /> : items.map((a) => (
            <Card key={a.id}><CardContent className="space-y-1 pt-5">
              <div className="flex items-start justify-between gap-2"><div className="font-medium">{a.title}</div>{canPost && <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this announcement?" action={deleteAnnouncementAction.bind(null, a.id)}>Delete</ActionButton>}</div>
              <p className="whitespace-pre-line text-sm">{a.body}</p>
              <p className="text-xs text-muted-foreground">
                {timeAgo(a.createdAt)} · To: {a.departmentIds.length ? a.departmentIds.map((id) => deptName.get(id) ?? "?").join(", ") : "all departments"}{a.graduationYears.length ? ` · batch ${a.graduationYears.join(", ")}` : ""}
              </p>
            </CardContent></Card>
          ))}
        </div>
      </div>
    </>
  );
}

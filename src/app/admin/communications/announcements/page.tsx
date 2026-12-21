import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { deletePlatformAnnouncementAction } from "@/server/actions/admin";
import { timeAgo } from "@/lib/utils";
import { AUDIENCES } from "./audiences";
import { PlatformAnnouncementForm } from "./form";

export default async function PlatformAnnouncements() {
  await requirePortal("SUPER_ADMIN");
  const announcements = await db.announcement.findMany({ where: { orgId: null }, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <>
      <PageHeader title="Announcements" back={{ href: "/admin/communications", label: "Communications Center" }} description="Tell students, employers and colleges about incidents, maintenance and news. Each person gets it in their notifications." />
      <div className="grid items-start gap-5 lg:grid-cols-[380px_1fr]">
        <Card><CardHeader><CardTitle>New announcement</CardTitle><CardDescription>For a banner on every page during maintenance, use the maintenance banner in System Settings.</CardDescription></CardHeader><CardContent><PlatformAnnouncementForm /></CardContent></Card>
        <Card><CardHeader><CardTitle>Published</CardTitle></CardHeader><CardContent className="space-y-3">
          {announcements.length === 0 ? <p className="text-sm text-muted-foreground">No announcements yet.</p> : announcements.map((a) => (
            <div key={a.id} className="rounded-2xl border p-4">
              <div className="flex items-start justify-between gap-2"><div className="text-sm font-medium">{a.title}</div><ActionButton size="sm" variant="ghost" className="text-destructive" confirm={{ title: "Delete this announcement?", description: "It leaves this list. Notifications people already have stay." }} action={deletePlatformAnnouncementAction.bind(null, a.id)}>Delete</ActionButton></div>
              <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">{AUDIENCES.find((x) => x.value === (a.audience ?? "STUDENT"))?.label} · {timeAgo(a.createdAt)}</p>
            </div>
          ))}
        </CardContent></Card>
      </div>
    </>
  );
}

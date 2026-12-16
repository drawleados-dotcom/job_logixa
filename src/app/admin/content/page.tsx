import { db } from "@/lib/db";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { deleteContentAction, deletePlatformAnnouncementAction } from "@/server/actions/admin";
import { humanize, timeAgo } from "@/lib/utils";
import { ContentDialog, PlatformAnnouncementForm } from "./forms";

const KINDS = [
  { kind: "BANNER", title: "Home page banner", hint: "The first published banner is shown above the hero on the home page." },
  { kind: "FAQ", title: "FAQs", hint: "Shown on the FAQs and Help Center pages, grouped by audience." },
  { kind: "TESTIMONIAL", title: "Testimonials", hint: "Shown on the home page and the For Students / Colleges / Employers pages." },
] as const;

export default async function ContentPage() {
  const [items, announcements] = await Promise.all([
    db.contentItem.findMany({ orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] }),
    db.announcement.findMany({ where: { orgId: null }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return (
    <>
      <PageHeader title="Website content & announcements" description="Manage the public website's banner, FAQs and testimonials, and post platform-wide announcements to all students." />
      <div className="space-y-6">
        {KINDS.map((k) => {
          const rows = items.filter((i) => i.kind === k.kind);
          return (
            <Card key={k.kind}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div><CardTitle>{k.title}</CardTitle><p className="text-xs text-muted-foreground">{k.hint}</p></div>
                <ContentDialog kind={k.kind} />
              </CardHeader>
              <CardContent>
                {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet — the website shows built-in defaults until you add some.</p> : (
                  <ul className="divide-y">
                    {rows.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{r.title} {!r.published && <StatusBadge status="DRAFT" label="Hidden" />} {r.audience && <span className="text-xs text-muted-foreground">{humanize(r.audience)}</span>}</div>
                          <p className="line-clamp-2 text-sm text-muted-foreground">{r.body}</p>
                          {r.author && <p className="text-xs text-muted-foreground">— {r.author}{r.authorRole && `, ${r.authorRole}`}</p>}
                        </div>
                        <div className="flex gap-1">
                          <ContentDialog kind={r.kind} item={JSON.parse(JSON.stringify(r))} />
                          <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this item?" action={deleteContentAction.bind(null, r.id)}>Delete</ActionButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
        <Card>
          <CardHeader><CardTitle>Platform announcements</CardTitle><p className="text-xs text-muted-foreground">Sent to every student&apos;s notifications, and shown in Recent Activity on their dashboard.</p></CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <PlatformAnnouncementForm />
            <div className="space-y-3">
              {announcements.length === 0 ? <p className="text-sm text-muted-foreground">No platform announcements.</p> : announcements.map((a) => (
                <div key={a.id} className="rounded-2xl border p-3">
                  <div className="flex items-start justify-between gap-2"><div className="text-sm font-medium">{a.title}</div><ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this announcement?" action={deletePlatformAnnouncementAction.bind(null, a.id)}>Delete</ActionButton></div>
                  <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
                  <p className="text-xs text-muted-foreground">{timeAgo(a.createdAt)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

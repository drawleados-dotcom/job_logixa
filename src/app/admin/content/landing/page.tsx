import { requirePortal } from "@/lib/auth/current";
import { getLandingDraft, landingHistory } from "@/lib/services/landing";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { restoreLandingAction } from "@/server/actions/landing";
import { formatDateTime } from "@/lib/utils";
import { LandingEditor } from "./editor";

/** Content & CMS → Landing page: the website's sections, their order, visibility, texts and images. */
export default async function LandingEditorPage() {
  const actor = await requirePortal("SUPER_ADMIN");
  const [content, { draft, versions }] = await Promise.all([getLandingDraft(actor), landingHistory(actor)]);
  return (
    <>
      <PageHeader title="Landing page" back={{ href: "/admin/content", label: "Content & CMS" }} description="Edit the website's sections: move them up or down, hide or show them, and change their text and images. Visitors see your changes once you publish." />
      <LandingEditor version={`${draft?.updatedAt.getTime() ?? 0}:${versions[0]?.id ?? ""}`} initial={content} draft={draft ? { when: formatDateTime(draft.updatedAt), by: draft.authorName } : null} />
      <Card id="history" className="mt-6 scroll-mt-24">
        <CardHeader><CardTitle>Version history</CardTitle><CardDescription>Every time the page is published, the version is kept here. Restoring one puts it straight back on the website.</CardDescription></CardHeader>
        <CardContent>
          {versions.length === 0 ? <p className="text-sm text-muted-foreground">Nothing published yet. The website shows its original content.</p> : (
            <ul className="divide-y">
              {versions.map((v, i) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium">{formatDateTime(v.createdAt)}{i === 0 && <StatusBadge status="PUBLISHED" label="Live" />}</div>
                    <p className="break-words text-xs text-muted-foreground">{[v.authorName, v.note].filter(Boolean).join(" · ")}</p>
                    {v.oldDesign && <p className="text-xs text-muted-foreground">From the design before this one: only its section order, menu names and footer are used.</p>}
                  </div>
                  {i > 0 && <ActionButton size="sm" variant="outline" confirm={{ title: "Put this version back on the website?", description: "The version that is live now stays in the history.", confirmLabel: "Restore" }} action={restoreLandingAction.bind(null, v.id)}>Restore</ActionButton>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

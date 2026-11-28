import { getActor } from "@/lib/auth/current";
import { listOfferTemplates } from "@/lib/services/hiring";
import { ORG_ADMIN_ROLES, RECRUITER_ROLES } from "@/lib/permissions";
import { PageHeader, EmptyState, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { approveOfferTemplateAction, deleteOfferTemplateAction } from "@/server/actions/company";
import { formatDate } from "@/lib/utils";
import { FileText } from "lucide-react";
import { TemplateDialog } from "./template-form";

export default async function OfferTemplatesPage() {
  const actor = await getActor();
  const templates = await listOfferTemplates(actor);
  const isAdmin = ORG_ADMIN_ROLES.includes(actor!.memberRole!);
  const canEdit = RECRUITER_ROLES.includes(actor!.memberRole!);
  return (
    <>
      <PageHeader title="Offer letter templates" back={{ href: "/company/offers", label: "Offers" }}
        description="Only approved templates can be used for offers. Templates saved by an owner or admin are approved automatically; a recruiter's changes need approval."
        actions={canEdit ? <TemplateDialog /> : undefined} />
      <Card className="mb-6"><CardContent className="pt-5 text-sm">
        <b>Placeholders:</b> <code className="rounded bg-muted px-1">{"{{candidateName}}"}</code> <code className="rounded bg-muted px-1">{"{{jobTitle}}"}</code> <code className="rounded bg-muted px-1">{"{{companyName}}"}</code> <code className="rounded bg-muted px-1">{"{{salary}}"}</code> <code className="rounded bg-muted px-1">{"{{bonus}}"}</code> <code className="rounded bg-muted px-1">{"{{joiningDate}}"}</code> <code className="rounded bg-muted px-1">{"{{location}}"}</code>
        <p className="mt-1 text-muted-foreground">Separate paragraphs with a blank line. The letter is generated as a PDF when the offer is sent.</p>
      </CardContent></Card>
      {templates.length === 0 ? <EmptyState icon={FileText} title="No templates yet" description="Create a template so recruiters can issue consistent, approved offer letters." /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div><CardTitle>{t.name}</CardTitle><p className="text-xs text-muted-foreground">{t.title} · updated {formatDate(t.updatedAt)}</p></div>
                <StatusBadge status={t.approved ? "APPROVED" : "PENDING_APPROVAL"} label={t.approved ? "Approved" : "Needs approval"} />
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="line-clamp-6 whitespace-pre-line text-sm text-muted-foreground">{t.body}</p>
                <div className="flex flex-wrap gap-2">
                  {canEdit && <TemplateDialog template={{ id: t.id, name: t.name, title: t.title, body: t.body }} />}
                  {isAdmin && !t.approved && <ActionButton size="sm" action={approveOfferTemplateAction.bind(null, t.id)}>Approve</ActionButton>}
                  {isAdmin && <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this template?" action={deleteOfferTemplateAction.bind(null, t.id)}>Delete</ActionButton>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

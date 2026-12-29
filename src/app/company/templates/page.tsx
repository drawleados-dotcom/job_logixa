import Link from "next/link";
import { FileText, Link2, MessageSquareText, Workflow } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listOfferTemplates } from "@/lib/services/hiring";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { HR_APPROVER_ROLES, ORG_ADMIN_ROLES, RECRUITER_ROLES } from "@/lib/permissions";
import { STAGE_MESSAGES } from "@/lib/stage-messages";
import { PageHeader, EmptyState, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { PipelineStagesForm } from "@/components/app/pipeline-stages-form";
import { approveOfferTemplateAction, deleteOfferTemplateAction } from "@/server/actions/company";
import { cn, formatDate } from "@/lib/utils";
import { TemplateDialog } from "./offer-template-form";
import { StageMessageDialog } from "./stage-message-form";
import { listParams } from "@/lib/list-params";

export const metadata = { title: "Templates" };

const TABS = [
  { value: "messages", label: "Stage messages", short: "Messages", icon: MessageSquareText },
  { value: "stages", label: "Hiring stages", short: "Stages", icon: Workflow },
  { value: "offers", label: "Offer letters", short: "Offers", icon: FileText },
] as const;

/** Recruitment templates: the messages sent at each stage, the hiring stages themselves, and offer letters. */
export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await listParams(searchParams);
  const tab = TABS.find((t) => t.value === sp.tab)?.value ?? "messages";
  const actor = await requirePortal("COMPANY");
  const orgId = actor.org!.id;
  const role = actor.memberRole!;
  const canRecruit = RECRUITER_ROLES.includes(role);

  return (
    <>
      <PageHeader title="Templates" description="What candidates receive at each stage, the stages your team uses, and offer letters." />
      {/* Phones: three separate boxes that always fit. From sm up: one navy pill bar. */}
      <nav aria-label="Templates" className="mb-6 grid grid-cols-3 gap-2 sm:flex sm:w-fit sm:max-w-full sm:items-center sm:gap-1 sm:overflow-x-auto sm:rounded-full sm:bg-primary sm:p-1">
        {TABS.map(({ value, label, short, icon: Icon }) => (
          <Link key={value} href={`/company/templates?tab=${value}`} scroll={false} aria-current={tab === value ? "page" : undefined}
            className={cn(
              "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-medium shadow-sm transition-colors sm:h-10 sm:shrink-0 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-sm sm:shadow-none",
              tab === value
                ? "bg-primary text-primary-foreground sm:bg-card sm:text-foreground sm:shadow-sm"
                : "bg-card text-foreground ring-1 ring-black/[0.04] hover:bg-muted sm:bg-transparent sm:text-primary-foreground/75 sm:ring-0 sm:hover:bg-transparent sm:hover:text-primary-foreground",
            )}>
            <Icon className="h-4 w-4 shrink-0" /><span className="truncate sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span>
          </Link>
        ))}
      </nav>
      {tab === "messages" && <StageMessages orgId={orgId} canEdit={canRecruit} />}
      {tab === "stages" && <HiringStages orgId={orgId} isOwner={role === "OWNER"} />}
      {tab === "offers" && <OfferLetters isAdmin={HR_APPROVER_ROLES.includes(role)} canDelete={ORG_ADMIN_ROLES.includes(role)} canEdit={canRecruit} />}
    </>
  );
}

async function StageMessages({ orgId, canEdit }: { orgId: string; canEdit: boolean }) {
  const [templates, stages] = await Promise.all([getStageTemplates(orgId), getStageSettings(orgId)]);
  return (
    <>
      <p className="mb-5 max-w-3xl text-sm text-muted-foreground">
        When you move a candidate to one of these stages, the message is filled in for you and shown to them in My applications. You can change it before sending.
        Assessment and interview messages carry a link (shown as a button), a document, or both.
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        {STAGE_MESSAGES.map((m) => {
          const t = templates[m.kind];
          const off = m.stages.filter((s) => !stages.enabled.includes(s));
          return (
            <Card key={m.kind} className="flex flex-col">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle>{m.title}</CardTitle>
                  <CardDescription>
                    Sent when moving to {m.stages.map((s) => stages.labels[s]).join(" or ")}
                    {m.kind === "HIRED" && " or confirming they joined"}
                    {off.length === m.stages.length && " · this stage is turned off"}
                  </CardDescription>
                </div>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", t.saved ? "bg-brand-teal/10 text-brand-teal" : "bg-muted text-muted-foreground")}>
                  {t.saved ? `Updated ${formatDate(t.updatedAt)}` : "Default"}
                </span>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <p className="whitespace-pre-line break-words rounded-2xl bg-muted/50 p-3 text-sm">{t.body}</p>
                {m.attach && (
                  <div className="flex flex-wrap gap-2 text-sm">
                    {t.linkUrl
                      ? <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-teal px-3 py-1.5 font-medium text-white"><Link2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t.linkLabel || m.linkLabel}</span></span>
                      : null}
                    {t.document && <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t.document.name}</span></span>}
                    {!t.linkUrl && !t.document && <span className="text-xs text-warning">No link or document yet: add them here, or when you send it.</span>}
                  </div>
                )}
                {canEdit && <div className="mt-auto pt-1"><StageMessageDialog template={t} /></div>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}

async function HiringStages({ orgId, isOwner }: { orgId: string; isOwner: boolean }) {
  const stages = await getStageSettings(orgId);
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Hiring stages</CardTitle>
        <CardDescription>{isOwner ? "Choose the stages your team moves candidates through, rename them, and add your own. Only you, as the owner, can change this." : "The stages your team moves candidates through. Your company owner can change them."}</CardDescription>
      </CardHeader>
      <CardContent><PipelineStagesForm settings={stages} canEdit={isOwner} /></CardContent>
    </Card>
  );
}

async function OfferLetters({ isAdmin, canDelete, canEdit }: { isAdmin: boolean; canDelete: boolean; canEdit: boolean }) {
  const templates = await listOfferTemplates(await requirePortal("COMPANY"));
  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">Only approved templates can be used for offers. Templates saved by an owner or admin are approved automatically; a recruiter&apos;s changes need approval.</p>
        {canEdit && <TemplateDialog />}
      </div>
      <Card className="mb-6"><CardContent className="pt-5 text-sm">
        <b>Placeholders:</b> <code className="rounded bg-muted px-1">{"{{candidateName}}"}</code> <code className="rounded bg-muted px-1">{"{{jobTitle}}"}</code> <code className="rounded bg-muted px-1">{"{{companyName}}"}</code> <code className="rounded bg-muted px-1">{"{{salary}}"}</code> <code className="rounded bg-muted px-1">{"{{bonus}}"}</code> <code className="rounded bg-muted px-1">{"{{joiningDate}}"}</code> <code className="rounded bg-muted px-1">{"{{location}}"}</code>
        <p className="mt-1 text-muted-foreground">Separate paragraphs with a blank line. The letter is generated as a PDF when the offer is sent.</p>
      </CardContent></Card>
      {templates.length === 0 ? <EmptyState icon={FileText} title="No offer templates yet" description="Create a template so recruiters can issue consistent, approved offer letters." /> : (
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
                  {canDelete && <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this template?" action={deleteOfferTemplateAction.bind(null, t.id)}>Delete</ActionButton>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

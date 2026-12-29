import Link from "next/link";
import { Check, ImageIcon, Minus } from "lucide-react";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { assetUrl } from "@/lib/storage";
import { ACTIONS, EMPLOYER_PRINCIPALS, HR_APPROVER_ROLES, MATRIX, ORG_ADMIN_ROLES, PRINCIPAL_LABEL } from "@/lib/permissions";
import { slaOf } from "@/lib/recruitment-sla";
import { removeOrgBannerAction, uploadOrgBannerAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { formatDate, formatDateTime, humanize } from "@/lib/utils";
import { priceLabel, subscriptionName } from "@/lib/plans";
import { ActionButton, UploadForm } from "./action-button";
import { CompanyStory } from "./company-story";
import { BrandingForm, NotificationPrefsForm, SlaForm } from "./company-settings-forms";
import { DL, StatusBadge } from "./page";

/** The company's own sections of Settings. Company details and team members are the same content as their pages. */

const AUDIT_ROWS = 25;

export async function loadCompanySettings(actor: Actor) {
  const orgId = actor.org!.id;
  const isAdmin = ORG_ADMIN_ROLES.includes(actor.memberRole!);
  const [org, members, invites, subscription, logs] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    db.orgMember.findMany({ where: { orgId }, select: { userId: true, role: true, mutedNotifications: true } }),
    db.orgInvite.count({ where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() } } }),
    isAdmin ? db.subscription.findUnique({ where: { orgId } }) : null,
    isAdmin ? db.auditLog.findMany({ where: { orgId }, orderBy: { createdAt: "desc" }, take: AUDIT_ROWS, include: { actor: { select: { name: true } } } }) : [],
  ]);
  return { org, banner: await assetUrl(org.bannerKey), members, seatsUsed: members.length + invites, subscription, logs, isAdmin, muted: members.find((m) => m.userId === actor.id)?.mutedNotifications ?? [] };
}
type Data = Awaited<ReturnType<typeof loadCompanySettings>>;

export function RolesSection({ data }: { data: Data }) {
  const capabilities = MATRIX.filter((c) => EMPLOYER_PRINCIPALS.some((p) => c.grants[p.principal]));
  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{EMPLOYER_PRINCIPALS.map((p) => {
        const n = data.members.filter((m) => p.roles.includes(m.role)).length;
        return <li key={p.principal}><Card className="h-full p-5"><h3 className="font-semibold">{PRINCIPAL_LABEL[p.principal]}</h3><p className="text-xs text-muted-foreground">{n} {n === 1 ? "member" : "members"}</p><p className="mt-3 text-sm text-muted-foreground">{p.summary}</p></Card></li>;
      })}</ul>
      <Card id="permissions">
        <CardHeader><CardTitle>What each role can do</CardTitle><CardDescription>Applied to every request, within your company only.{data.isAdmin && " Change someone's role under Team Members."}</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-2 pr-3 font-medium">Area</th>{EMPLOYER_PRINCIPALS.map((p) => <th key={p.principal} className="px-2 py-2 font-medium">{PRINCIPAL_LABEL[p.principal]}</th>)}</tr></thead>
            <tbody>{capabilities.map((c) => (
              <tr key={c.key} className="border-t align-top">
                <td className="py-2 pr-3 font-medium">{c.label}</td>
                {EMPLOYER_PRINCIPALS.map((p) => {
                  const allowed = ACTIONS.filter((a) => c.grants[p.principal]?.[a]);
                  return <td key={p.principal} className="px-2 py-2">{allowed.length ? <span className="flex gap-1.5"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-success" />{humanize(allowed.join(", "))}</span> : <Minus aria-label="No access" className="h-4 w-4 text-muted-foreground/40" />}</td>;
                })}
              </tr>
            ))}</tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

export const NotificationsSection = ({ data }: { data: Data }) => (
  <Card id="notifications" className="max-w-3xl"><CardHeader><CardTitle>Notifications</CardTitle><CardDescription>What you&apos;re told about in Talentsphere and by email. This changes your notifications only.</CardDescription></CardHeader><CardContent><NotificationPrefsForm muted={data.muted} /></CardContent></Card>
);

export const SlaSection = ({ data, actor }: { data: Data; actor: Actor }) => (
  <Card id="recruitment-sla"><CardHeader><CardTitle>Recruitment SLAs</CardTitle><CardDescription>The most business days a candidate should wait at each step. The bottleneck detector and the health score use these.</CardDescription></CardHeader>
    <CardContent><SlaForm sla={slaOf(data.org.recruitmentSla)} canEdit={HR_APPROVER_ROLES.includes(actor.memberRole!)} /></CardContent></Card>
);

export function BillingSection({ data }: { data: Data }) {
  const { subscription: s, seatsUsed } = data;
  return (
    <Card id="billing" className="max-w-3xl">
      <CardHeader><CardTitle>Billing & plans</CardTitle><CardDescription>Talentsphere manages plans and invoices with you directly.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        <DL items={[["Plan", subscriptionName(s)], ["Price", s?.price && s.cycle ? priceLabel(s.price, s.cycle) : null], ["Status", <StatusBadge key="status" status={s?.status ?? "ACTIVE"} />], ["Renews on", s?.renewsAt ? formatDate(s.renewsAt, undefined, "UTC") : "No renewal date"], ["Started", s ? formatDate(s.createdAt) : null]]} />
        <div className="text-sm">
          <div className="mb-1.5 flex justify-between"><span className="font-medium">Team seats</span><span className="tabular-nums text-muted-foreground">{seatsUsed} of {s?.seats ?? "unlimited"} used</span></div>
          {s && <Progress value={Math.min(100, Math.round((seatsUsed / Math.max(1, s.seats)) * 100))} />}
          <p className="mt-1.5 text-xs text-muted-foreground">Pending invitations use a seat.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href="/company/plans">See plans and prices</Link></Button>
          <Button asChild variant="outline"><Link href="/company/support">Contact support</Link></Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** "org.logo_updated" → "Logo updated". */
const auditLabel = (action: string) => humanize(action.split(".").slice(1).join(" ") || action);

export const AuditSection = ({ data }: { data: Data }) => (
  <Card id="audit-log" className="lg:col-span-2"><CardHeader><CardTitle>Audit log</CardTitle><CardDescription>The latest {AUDIT_ROWS} security and administrative changes in your company.</CardDescription></CardHeader>
    <CardContent>{data.logs.length === 0 ? <p className="text-sm text-muted-foreground">Nothing recorded yet.</p> : (
      <Table><THead><TR><TH>When</TH><TH>Change</TH><TH>Area</TH><TH>By</TH></TR></THead>
        <TBody>{data.logs.map((l) => <TR key={l.id}><TD className="whitespace-nowrap">{formatDateTime(l.createdAt)}</TD><TD className="font-medium" title={l.action}>{auditLabel(l.action)}</TD><TD>{l.entityType.replace(/([a-z])([A-Z])/g, "$1 $2")}</TD><TD>{l.actor?.name ?? "System"}</TD></TR>)}</TBody></Table>
    )}</CardContent></Card>
);

export function BrandingSection({ data }: { data: Data }) {
  const { org, banner, isAdmin } = data;
  return (
    <div className="space-y-6">
      <Card id="branding"><CardHeader><CardTitle>Company banner</CardTitle><CardDescription>Shown to students on your jobs. A wide image works best, such as 1600 × 400 pixels. The logo is under Company Details.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {banner
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={banner} alt={`${org.name} banner`} className="aspect-[4/1] w-full rounded-2xl border object-cover" />
            : <div className="flex aspect-[4/1] w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-sm text-muted-foreground"><ImageIcon aria-hidden="true" className="h-5 w-5" />No banner yet</div>}
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <UploadForm action={uploadOrgBannerAction} success="Banner updated" className="flex min-w-0 flex-wrap gap-2"><Input type="file" name="file" accept=".png,.jpg,.jpeg,.webp" required aria-label="Banner image" className="max-w-xs" /><Button type="submit" variant="outline">{banner ? "Replace banner" : "Upload banner"}</Button></UploadForm>
              {banner && <ActionButton variant="ghost" className="text-destructive" confirm={{ title: "Remove the banner?", confirmLabel: "Remove", destructive: true }} action={removeOrgBannerAction}>Remove</ActionButton>}
            </div>
          )}
        </CardContent></Card>
      <Card><CardHeader><CardTitle>Company story</CardTitle><CardDescription>Students read this on the Company tab of your jobs.</CardDescription></CardHeader>
        <CardContent>{isAdmin
          // Remounts when the description changes elsewhere (Company Details edits it too), so an old copy is never saved back.
          ? <BrandingForm key={org.description} value={{ description: org.description ?? "", mission: org.mission ?? "", culture: org.culture ?? "", employeeStories: org.employeeStories.map((s) => ({ name: s.name, role: s.role ?? "", story: s.story })), internshipPrograms: org.internshipPrograms.map((p) => ({ title: p.title, duration: p.duration ?? "", description: p.description ?? "" })) }} />
          : <div className="space-y-5"><p className="text-xs text-muted-foreground">Only company administrators can edit this.</p>{org.description && <p className="whitespace-pre-line text-sm">{org.description}</p>}<CompanyStory org={org} /></div>}
        </CardContent></Card>
    </div>
  );
}

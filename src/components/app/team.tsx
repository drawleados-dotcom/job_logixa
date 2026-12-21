import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, StatusBadge } from "./page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, Avatar } from "@/components/ui/misc";
import { ActionButton } from "./action-button";
import { removeMemberAction, revokeInviteAction } from "@/server/actions/org";
import { InviteForm, RoleSelect } from "./team-forms";
import { COMPANY_ROLE_LABEL, ORG_ROLES_COLLEGE, ORG_ROLES_COMPANY } from "@/lib/constants";
import { formatDate, humanize } from "@/lib/utils";
import { subscriptionName } from "@/lib/plans";

export async function TeamPage({ actor }: { actor: Actor }) {
  const orgId = actor.org!.id;
  const [members, invites, sub] = await Promise.all([
    db.orgMember.count({ where: { orgId } }),
    db.orgInvite.count({ where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() } } }),
    db.subscription.findUnique({ where: { orgId } }),
  ]);
  return (
    <>
      <PageHeader title="Team" description={`${members + invites} of ${sub?.seats ?? "∞"} seats used · ${subscriptionName(sub)} plan`} />
      <TeamContent actor={actor} />
    </>
  );
}

/** Invitations, members and their roles (the Team page, and Settings → Team Members). */
export async function TeamContent({ actor }: { actor: Actor }) {
  const orgId = actor.org!.id;
  const [members, invites] = await Promise.all([
    db.orgMember.findMany({ where: { orgId }, include: { user: { select: { name: true, email: true, status: true, lastLoginAt: true } } }, orderBy: { createdAt: "asc" } }),
    db.orgInvite.findMany({ where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  const isAdmin = ["OWNER", "ADMIN"].includes(actor.memberRole!);
  const roles = (actor.org!.type === "COMPANY" ? ORG_ROLES_COMPANY : ORG_ROLES_COLLEGE) as readonly string[];
  const label = (r: string) => (actor.org!.type === "COMPANY" ? COMPANY_ROLE_LABEL[r] : undefined) ?? humanize(r);
  const options = roles.map((r) => ({ value: r, label: label(r) }));
  return (
    <>
      {isAdmin && <Card className="mb-6"><CardHeader><CardTitle>Invite a team member</CardTitle></CardHeader><CardContent><InviteForm roles={options.filter((r) => r.value !== "OWNER")} /></CardContent></Card>}
      {/* Phones: one row per member instead of a five-column table. */}
      <Card className="mb-6 md:hidden"><ul className="divide-y divide-border/70">{members.map((m) => (
        <li key={m.id} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2"><Avatar name={m.user.name} className="h-9 w-9 shrink-0" /><div className="min-w-0"><div className="truncate font-medium">{m.user.name}{m.userId === actor.id && " (you)"}</div><div className="truncate text-xs text-muted-foreground">{m.user.email}</div></div></div>
            <StatusBadge status={m.user.status} className="shrink-0" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {isAdmin && m.userId !== actor.id ? <RoleSelect memberId={m.id} value={m.role} roles={options} /> : <span>{label(m.role)}</span>}
            <span className="text-xs text-muted-foreground">Last login {formatDate(m.user.lastLoginAt)}</span>
            {isAdmin && m.userId !== actor.id && m.role !== "OWNER" && <ActionButton size="sm" variant="ghost" className="ml-auto text-destructive" confirm={`Remove ${m.user.name}? They will lose access immediately.`} action={removeMemberAction.bind(null, m.id)}>Remove</ActionButton>}
          </div>
        </li>
      ))}</ul></Card>
      <Card className="mb-6 max-md:hidden"><Table>
        <THead><TR><TH>Member</TH><TH>Role</TH><TH>Status</TH><TH>Last login</TH><TH></TH></TR></THead>
        <TBody>{members.map((m) => (
          <TR key={m.id}>
            <TD><div className="flex items-center gap-2"><Avatar name={m.user.name} className="h-8 w-8" /><div><div className="font-medium">{m.user.name}{m.userId === actor.id && " (you)"}</div><div className="text-xs text-muted-foreground">{m.user.email}</div></div></div></TD>
            <TD>{isAdmin && m.userId !== actor.id ? <RoleSelect memberId={m.id} value={m.role} roles={options} /> : label(m.role)}</TD>
            <TD><StatusBadge status={m.user.status} /></TD>
            <TD>{formatDate(m.user.lastLoginAt)}</TD>
            <TD>{isAdmin && m.userId !== actor.id && m.role !== "OWNER" && <ActionButton size="sm" variant="ghost" className="text-destructive" confirm={`Remove ${m.user.name}? They will lose access immediately.`} action={removeMemberAction.bind(null, m.id)}>Remove</ActionButton>}</TD>
          </TR>
        ))}</TBody>
      </Table></Card>
      {invites.length > 0 && <Card><CardHeader><CardTitle>Pending invitations</CardTitle></CardHeader><CardContent><ul className="divide-y">{invites.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0 break-words">{i.email} · {label(i.role)} · expires {formatDate(i.expiresAt)}</span>{isAdmin && <ActionButton size="sm" variant="ghost" action={revokeInviteAction.bind(null, i.id)}>Revoke</ActionButton>}</li>)}</ul></CardContent></Card>}
    </>
  );
}

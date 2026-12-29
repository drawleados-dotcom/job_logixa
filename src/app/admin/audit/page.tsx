import type { Prisma } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ADMIN_ROLES } from "@/lib/permissions";
import { DECISION_ACTIONS } from "@/lib/services/admin-overview";
import { formatDateTime } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 50;
export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { view: ["decisions", "admins"] });
  const page = pageParam(sp.page);
  const admins: Prisma.AuditLogWhereInput = { actor: { role: { in: ADMIN_ROLES } } };
  const where: Prisma.AuditLogWhereInput = { AND: [sp.view === "decisions" ? { action: { in: DECISION_ACTIONS } } : sp.view === "admins" ? admins : {}], ...(sp.action ? { action: { contains: sp.action } } : {}), ...(sp.entity ? { entityType: sp.entity } : {}), ...(sp.actor ? { actor: { email: { contains: sp.actor, mode: "insensitive" } } } : {}) };
  const [logs, total] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { name: true, email: true } }, org: { select: { name: true } } } }), db.auditLog.count({ where })]);
  return (
    <>
      <PageHeader title={sp.view === "decisions" ? "Decision log" : "Audit logs"} back={sp.view === "decisions" ? { href: "/admin/approvals", label: "Approvals & Trust" } : { href: "/admin/security", label: "Security & Audit" }} description="Immutable record of security and administrative actions." />
      <FilterBar action="/admin/audit"><FilterSelect label="Show" name="view" allLabel="Everything" defaultValue={sp.view} options={[{ value: "decisions", label: "Approval decisions" }, { value: "admins", label: "By admins" }]} /><FilterInput label="Action contains" name="action" defaultValue={sp.action} placeholder="org.suspended" /><FilterInput label="Entity type" name="entity" defaultValue={sp.entity} placeholder="Organization" /><FilterInput label="Actor email" name="actor" defaultValue={sp.actor} /></FilterBar>
      <Card><Table><THead><TR><TH>When</TH><TH>Action</TH><TH>Actor</TH><TH>Organization</TH><TH>Entity</TH><TH>Details</TH><TH>IP</TH></TR></THead>
        <TBody>{logs.map((l) => <TR key={l.id}><TD className="whitespace-nowrap text-xs">{formatDateTime(l.createdAt)}</TD><TD><code className="text-xs">{l.action}</code></TD><TD className="text-xs">{l.actor?.email ?? "system"}</TD><TD className="text-xs">{l.org?.name ?? "—"}</TD><TD className="text-xs">{l.entityType}{l.entityId && ` · ${l.entityId.slice(-8)}`}</TD><TD className="max-w-xs truncate text-xs text-muted-foreground">{l.meta ? JSON.stringify(l.meta) : ""}</TD><TD className="text-xs">{l.ip ?? ""}</TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/audit" /></Card>
    </>
  );
}

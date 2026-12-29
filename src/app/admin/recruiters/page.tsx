import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { AdminRoleSelect } from "./role-select";
import { formatDate } from "@/lib/utils";
import { requirePortal } from "@/lib/auth/current";
import { BulkSelect, BulkDeleteBar, SelectAll, RowSelect, DeleteRowButton } from "@/components/app/bulk-delete";
import { listParams } from "@/lib/list-params";

export default async function Recruiters({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await listParams(searchParams, { type: ["COMPANY", "COLLEGE"] });
  const members = await db.orgMember.findMany({ where: type ? { org: { type: type as never } } : {}, include: { user: { select: { name: true, email: true, status: true, lastLoginAt: true } }, org: { select: { name: true, type: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
  const isSuper = (await requirePortal("SUPER_ADMIN")).role === "SUPER_ADMIN"; // only Super Admins change org roles
  const counts = await db.application.groupBy({ by: ["assignedToId"], where: { assignedToId: { in: members.map((m) => m.userId) } }, _count: true });
  return (
    <>
      <PageHeader title="Recruiters & staff" back={type === "COLLEGE" ? { href: "/admin/colleges", label: "College Management" } : { href: "/admin/companies", label: "Employer Management" }} description="Members of company and college teams. Role changes are audited." />
      <FilterBar action="/admin/recruiters"><FilterSelect label="Org type" name="type" defaultValue={type} options={[{ value: "COMPANY", label: "Company" }, { value: "COLLEGE", label: "College" }]} /></FilterBar>
      <Card><BulkSelect>{isSuper && <BulkDeleteBar kind="member" noun="staff account" />}<Table><THead><TR>{isSuper && <TH className="w-10"><SelectAll ids={members.map((m) => m.id)} /></TH>}<TH>Member</TH><TH>Organization</TH><TH>Role</TH><TH>Assigned candidates</TH><TH>Status</TH><TH>Last login</TH>{isSuper && <TH></TH>}</TR></THead>
        <TBody>{members.map((m) => <TR key={m.id}>{isSuper && <TD><RowSelect id={m.id} label={m.user.name} /></TD>}<TD><div className="font-medium">{m.user.name}</div><div className="text-xs text-muted-foreground">{m.user.email}</div></TD><TD>{m.org.name}<div className="text-xs text-muted-foreground">{m.org.type.toLowerCase()}</div></TD><TD>{isSuper ? <AdminRoleSelect memberId={m.id} value={m.role} type={m.org.type} /> : m.role.toLowerCase().replace("_", " ")}</TD><TD>{counts.find((c) => c.assignedToId === m.userId)?._count ?? 0}</TD><TD><StatusBadge status={m.user.status} /></TD><TD>{formatDate(m.user.lastLoginAt)}</TD>{isSuper && <TD className="text-right"><DeleteRowButton kind="member" id={m.id} name={m.user.name} /></TD>}</TR>)}</TBody>
      </Table></BulkSelect></Card>
    </>
  );
}

import Link from "next/link";
import type { OrgStatus, OrgType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { OrgStatusButtons } from "./status-buttons";

const PAGE = 25;
export default async function Orgs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.OrganizationWhereInput = { ...(sp.type ? { type: sp.type as OrgType } : {}), ...(sp.status ? { status: sp.status as OrgStatus } : {}), ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}) };
  const [orgs, total] = await Promise.all([
    db.organization.findMany({ where, orderBy: [{ status: "asc" }, { createdAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE, include: { _count: { select: { members: true, jobs: true, students: true, documents: true } }, subscription: { select: { plan: true } } } }),
    db.organization.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Organizations" description="Verify, suspend and reactivate companies and colleges." />
      <FilterBar action="/admin/organizations">
        <FilterInput label="Search" name="q" defaultValue={sp.q} />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={[{ value: "COMPANY", label: "Company" }, { value: "COLLEGE", label: "College" }]} />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["PENDING", "VERIFIED", "SUSPENDED", "REJECTED"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
      </FilterBar>
      <Card><Table>
        <THead><TR><TH>Organization</TH><TH>Type</TH><TH>Status</TH><TH>Members</TH><TH>Jobs / Students</TH><TH>Docs</TH><TH>Plan</TH><TH>Joined</TH><TH></TH></TR></THead>
        <TBody>{orgs.map((o) => (
          <TR key={o.id}>
            <TD><Link href={`/admin/organizations/${o.id}`} className="font-medium hover:text-primary">{o.name}</Link><div className="text-xs text-muted-foreground">{o.officialEmail}</div></TD>
            <TD>{o.type.toLowerCase()}</TD><TD><StatusBadge status={o.status} /></TD><TD>{o._count.members}</TD>
            <TD>{o.type === "COMPANY" ? o._count.jobs : o._count.students}</TD><TD>{o._count.documents}</TD><TD>{o.subscription?.plan.toLowerCase() ?? "—"}</TD><TD>{formatDate(o.createdAt)}</TD>
            <TD><OrgStatusButtons id={o.id} status={o.status} /></TD>
          </TR>
        ))}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/organizations" /></Card>
    </>
  );
}

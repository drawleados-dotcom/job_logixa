import Link from "next/link";
import type { OrgStatus, OrgType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { subscriptionName } from "@/lib/plans";
import { OrgStatusButtons } from "./status-buttons";
import { ORG_TYPES, orgHref } from "./org-types";
import { BulkSelect, BulkDeleteBar, SelectAll, RowSelect, DeleteRowButton } from "@/components/app/bulk-delete";
import { getActor } from "@/lib/auth/current";
import { flaggedCompaniesWhere } from "@/lib/services/admin-overview";
import { awaitingApprovalWhere, onboardingIds, onboardingWhere } from "@/lib/services/org-approval";
import { getSetting } from "@/lib/services/settings";
import { JobApprovalSwitch } from "@/components/app/setting-switch";
import { IMPORT_TEMPLATES } from "@/lib/services/org-import";
import { ImportOrgsDialog } from "./import-dialog";
import { listParams } from "@/lib/list-params";

const PAGE = 25;
/** "Pending" is what waits for an admin; an organization still filling in onboarding is "Onboarding". */
const statusWhere = (s?: string): Prisma.OrganizationWhereInput => (s === "PENDING" ? awaitingApprovalWhere : s === "ONBOARDING" ? onboardingWhere : s ? { status: s as OrgStatus } : {});
/** The Companies and Colleges tables. Without `type` it lists both, with a Type filter and column. */
export async function OrgList({ type, searchParams }: { type?: OrgType; searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { type: ["COMPANY", "COLLEGE"], status: ["PENDING", "ONBOARDING", "VERIFIED", "SUSPENDED", "REJECTED"] });
  const { list: href, plural, singular, back } = type ? { ...ORG_TYPES[type], back: { href: ORG_TYPES[type].href, label: ORG_TYPES[type].section } } : { list: "/admin/organizations", plural: "Organizations", singular: "Organization", back: { href: "/admin/approvals", label: "Approvals & Trust" } };
  const flagged = type === "COMPANY" && sp.view === "flagged";
  const typeFilter = type ?? (sp.type as OrgType | undefined);
  const page = pageParam(sp.page);
  const where: Prisma.OrganizationWhereInput = { ...(typeFilter ? { type: typeFilter } : {}), ...statusWhere(sp.status), ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}), ...(flagged ? flaggedCompaniesWhere : {}) };
  const [orgs, total] = await Promise.all([
    db.organization.findMany({ where, orderBy: [{ status: "asc" }, { createdAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE, include: { _count: { select: { members: true, jobs: true, students: true, documents: true } }, subscription: { select: { plan: true, planName: true } } } }),
    db.organization.count({ where }),
  ]);
  const [onboarding, approvalDefault] = await Promise.all([onboardingIds(orgs.filter((o) => o.status === "PENDING").map((o) => o.id)), getSetting("requireJobApproval")]);
  const isSuper = (await getActor())?.role === "SUPER_ADMIN"; // only Super Admins delete
  return (
    <>
      <PageHeader title={flagged ? "Flagged employers" : `All ${plural.toLowerCase()}`} back={back} description={`Verify, suspend and reactivate ${type ? plural.toLowerCase() : "employers and colleges"}.${isSuper ? ` Delete removes one permanently, with its ${type === "COLLEGE" ? "drives and events" : "jobs and applications"}.` : ""}`} actions={isSuper && type ? <ImportOrgsDialog type={type} template={IMPORT_TEMPLATES[type]} /> : undefined} />
      <FilterBar action={href}>
        {flagged && <input type="hidden" name="view" value="flagged" />}
        <FilterInput label="Search" name="q" defaultValue={sp.q} />
        {!type && <FilterSelect label="Type" name="type" defaultValue={sp.type} options={[{ value: "COMPANY", label: "Company" }, { value: "COLLEGE", label: "College" }]} />}
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["PENDING", "ONBOARDING", "VERIFIED", "SUSPENDED", "REJECTED"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
      </FilterBar>
      <Card><BulkSelect>{isSuper && <BulkDeleteBar kind="org" noun={singular.toLowerCase()} nounPlural={plural.toLowerCase()} />}<Table>
        <THead><TR>{isSuper && <TH className="w-10"><SelectAll ids={orgs.map((o) => o.id)} /></TH>}<TH>{singular}</TH>{!type && <TH>Type</TH>}<TH>Status</TH><TH>Members</TH><TH>{type === "COMPANY" ? "Jobs" : type === "COLLEGE" ? "Students" : "Jobs / Students"}</TH><TH>Docs</TH><TH>Plan</TH>{type !== "COLLEGE" && <TH>Job posting</TH>}<TH>Joined</TH><TH></TH></TR></THead>
        <TBody>{orgs.map((o) => (
          <TR key={o.id}>
            {isSuper && <TD><RowSelect id={o.id} label={o.name} /></TD>}
            <TD><Link href={orgHref(o)} className="font-medium hover:text-primary">{o.name}</Link><div className="text-xs text-muted-foreground">{o.officialEmail}</div></TD>
            {!type && <TD>{o.type.toLowerCase()}</TD>}<TD><StatusBadge status={onboarding.has(o.id) ? "ONBOARDING" : o.status} /></TD><TD>{o._count.members}</TD>
            <TD>{o.type === "COMPANY" ? o._count.jobs : o._count.students}</TD><TD>{o._count.documents}</TD><TD>{o.subscription ? subscriptionName(o.subscription) : "—"}</TD>
            {type !== "COLLEGE" && <TD>{o.type === "COMPANY" ? <JobApprovalSwitch compact orgId={o.id} value={o.jobApproval ?? approvalDefault} label={`Jobs from ${o.name} need approval`} onText="With approval" offText="Without approval" disabled={!isSuper} /> : "—"}</TD>}<TD>{formatDate(o.createdAt)}</TD>
            <TD><div className="flex items-center justify-end gap-1"><OrgStatusButtons id={o.id} status={o.status} approvals={o.firstApprovedById ? 1 : 0} onboarding={onboarding.has(o.id)} />{isSuper && <DeleteRowButton kind="org" id={o.id} name={o.name} />}</div></TD>
          </TR>
        ))}</TBody>
      </Table></BulkSelect><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath={href} /></Card>
    </>
  );
}

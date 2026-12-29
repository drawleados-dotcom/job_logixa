import type { InstitutionKind, InstitutionReview, Prisma } from "@prisma/client";
import { School } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { DecideButtons } from "./decide";
import { listParams } from "@/lib/list-params";

const PAGE = 30;
const STATUS_LABEL: Record<InstitutionReview, string> = { PENDING: "Pending", APPROVED: "Approved", REPLACED: "Replaced", REJECTED: "Rejected" };

/**
 * College and university names students typed that aren't in the lists. Platform Admins and Super Admins
 * approve them (they join the lists), replace them with a listed name, or reject them.
 */
export default async function InstitutionNames({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams);
  const page = pageParam(sp.page);
  const status = (sp.status && Object.hasOwn(STATUS_LABEL, sp.status) ? sp.status : sp.status === "all" ? undefined : "PENDING") as InstitutionReview | undefined;
  const kind = sp.kind === "COLLEGE" || sp.kind === "UNIVERSITY" ? (sp.kind as InstitutionKind) : undefined;
  const where: Prisma.InstitutionNameWhereInput = { ...(status ? { status } : {}), ...(kind ? { kind } : {}), ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}) };
  const [rows, total, pendingCount, partnerOrgs] = await Promise.all([
    db.institutionName.findMany({ where, orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.institutionName.count({ where }),
    db.institutionName.count({ where: { status: "PENDING" } }),
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true, city: true, state: true, country: true }, orderBy: { name: "asc" } }),
  ]);
  // Students whose profile still has one of the spellings, and who typed it first.
  const [counts, requesters] = await Promise.all([
    Promise.all(rows.map((r) => db.studentProfile.count({ where: r.kind === "COLLEGE" ? { collegeName: { in: r.spellings } } : { university: { in: r.spellings } } }))),
    db.user.findMany({ where: { id: { in: rows.map((r) => r.requestedById).filter((v): v is string => !!v) } }, select: { id: true, name: true } }),
  ]);
  const requester = new Map(requesters.map((u) => [u.id, u.name]));
  const partners = partnerOrgs.map((c) => ({ id: c.id, name: c.name, city: c.city, state: c.state, country: c.country ?? "India", cc: "", label: c.name, badge: "On Talentsphere" }));

  return (
    <>
      <PageHeader title="Institution names" back={{ href: "/admin/colleges", label: "College Management" }} description={`College and university names students typed that aren't in the list. Approve a name to add it to the list, fix it to a listed name, or reject it. The students' accounts work meanwhile. ${pendingCount} waiting for review.`} />
      <FilterBar action="/admin/institutions">
        <FilterInput label="Search" name="q" defaultValue={sp.q} />
        {/* The empty choice is the default, the names waiting for review. */}
        <FilterSelect label="Status" name="status" defaultValue={status === "PENDING" ? "" : status ?? "all"} allLabel="Pending" options={[{ value: "APPROVED", label: "Approved" }, { value: "REPLACED", label: "Replaced" }, { value: "REJECTED", label: "Rejected" }, { value: "all", label: "All" }]} />
        <FilterSelect label="Type" name="kind" defaultValue={kind} options={[{ value: "COLLEGE", label: "College" }, { value: "UNIVERSITY", label: "University" }]} />
      </FilterBar>
      <Card>
        {rows.length === 0 ? (
          <div className="p-6"><EmptyState icon={School} title={status === "PENDING" ? "No names waiting for review" : "No names found"} description={status === "PENDING" ? "When a student types a college or university that isn't in the list, it appears here." : undefined} /></div>
        ) : (
          <Table>
            <THead><TR><TH>Name typed</TH><TH>Type</TH><TH>Students</TH><TH>First typed</TH><TH>Status</TH><TH></TH></TR></THead>
            <TBody>
              {rows.map((r, i) => (
                <TR key={r.id}>
                  <TD className="font-medium">
                    {r.name}
                    {r.spellings.length > 1 && <div className="max-w-sm truncate text-xs font-normal text-muted-foreground" title={r.spellings.join(" · ")}>Also typed: {r.spellings.filter((s) => s !== r.name).join(" · ")}</div>}
                    {r.city && <div className="text-xs font-normal text-muted-foreground">{r.city}</div>}
                  </TD>
                  <TD>{r.kind === "COLLEGE" ? "College" : "University"}</TD>
                  <TD className="tabular-nums">{counts[i]}</TD>
                  <TD>{formatDate(r.createdAt)}{r.requestedById && requester.get(r.requestedById) && <div className="text-xs text-muted-foreground">by {requester.get(r.requestedById)}</div>}</TD>
                  <TD>
                    <StatusBadge status={r.status} label={STATUS_LABEL[r.status]} variant={r.status === "PENDING" ? "warning" : r.status === "REJECTED" ? "destructive" : "success"} />
                    {r.status === "REPLACED" && r.replacement && <div className="max-w-xs truncate text-xs text-muted-foreground">→ {r.replacement}</div>}
                    {r.status === "REJECTED" && r.note && <div className="max-w-xs truncate text-xs text-muted-foreground" title={r.note}>{r.note}</div>}
                    {r.reviewedAt && <div className="text-xs text-muted-foreground">{formatDate(r.reviewedAt)}</div>}
                  </TD>
                  <TD><DecideButtons id={r.id} name={r.name} kind={r.kind} students={counts[i]!} reviewed={r.status !== "PENDING"} partners={r.kind === "COLLEGE" ? partners : []} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/institutions" />
      </Card>
    </>
  );
}

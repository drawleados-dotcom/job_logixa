import { DriveStatus, type Prisma } from "@prisma/client";
import Link from "next/link";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { conflictingDriveIds, thisWeek } from "@/lib/services/admin-overview";
import { formatDate, plural } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 30, PATH = "/admin/drives";
const RUNNING: DriveStatus[] = ["PUBLISHED", "ONGOING"];
const VIEWS = {
  active: { label: "Active drives", hint: "Published or under way", where: async () => ({ status: { in: RUNNING } }) },
  week: { label: "This week", hint: "Published or under way, Monday to Sunday", where: async () => ({ status: { in: RUNNING }, driveDate: thisWeek() }) },
  conflicts: { label: "Same-day conflicts", hint: "Upcoming drives on the same day as another one of the same college, or with the same company", where: async () => ({ id: { in: [...(await conflictingDriveIds())] } }) },
};

/** Campus drives of every college. Read-only: colleges plan and run their own drives. */
export default async function AdminDrives({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { status: DriveStatus, view: VIEWS });
  const page = pageParam(sp.page);
  const view = VIEWS[sp.view as keyof typeof VIEWS];
  const rule: Prisma.PlacementDriveWhereInput = view ? await view.where() : {};
  const where: Prisma.PlacementDriveWhereInput = {
    AND: [rule, ...(sp.status ? [{ status: sp.status as DriveStatus }] : [])],
    ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { college: { name: { contains: sp.q, mode: "insensitive" } } }] } : {}),
  };
  const [drives, total] = await Promise.all([
    db.placementDrive.findMany({
      where, orderBy: { driveDate: view ? "asc" : "desc" }, skip: (page - 1) * PAGE, take: PAGE,
      include: { college: { select: { id: true, name: true } }, companies: { where: { status: "ACCEPTED" }, select: { company: { select: { name: true } } } }, _count: { select: { registrations: true, jobs: true } } },
    }),
    db.placementDrive.count({ where }),
  ]);
  return (
    <>
      <PageHeader title={view?.label ?? "Campus drives"} back={{ href: "/admin/jobs", label: "Jobs & Campus Drives" }} description={`${plural(total, "drive")}. ${view?.hint ?? "Colleges plan and run their own drives; this is every one of them"}.`} />
      <FilterBar action={PATH}>
        <FilterInput label="Drive or college" name="q" defaultValue={sp.q} />
        <FilterSelect label="Show" name="view" allLabel="All drives" defaultValue={sp.view} options={Object.entries(VIEWS).map(([value, v]) => ({ value, label: v.label }))} />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "PUBLISHED", "ONGOING", "COMPLETED", "CANCELLED"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
      </FilterBar>
      <Card><Table><THead><TR><TH>Drive</TH><TH>College</TH><TH>Date</TH><TH>Companies</TH><TH>Jobs</TH><TH>Registered</TH><TH>Status</TH></TR></THead>
        <TBody>{drives.map((d) => (
          <TR key={d.id}><TD className="font-medium">{d.title}<div className="text-xs font-normal text-muted-foreground">{d.venue}</div></TD><TD><Link href={`/admin/colleges/${d.college.id}`} className="hover:text-primary">{d.college.name}</Link></TD><TD className="whitespace-nowrap">{formatDate(d.driveDate)}</TD>
            <TD>{d.companies.map((c) => c.company.name).join(", ") || "—"}</TD><TD>{d._count.jobs}</TD><TD>{d._count.registrations}</TD><TD><StatusBadge status={d.status} /></TD></TR>
        ))}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath={PATH} /></Card>
    </>
  );
}

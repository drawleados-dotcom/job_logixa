import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { DriveDialog } from "./drive-form";
import { Megaphone } from "lucide-react";

export default async function CollegeDrives() {
  const actor = await requirePortal("COLLEGE");
  const orgId = actor!.org!.id;
  const [drives, departments] = await Promise.all([
    db.placementDrive.findMany({ where: { collegeId: orgId }, include: { _count: { select: { registrations: true, applications: true } }, companies: { where: { status: "ACCEPTED" }, select: { id: true } } }, orderBy: { driveDate: "desc" } }),
    db.department.findMany({ where: { orgId }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <>
      <PageHeader title="Placement drives" description="Create drives, invite companies, and track registrations through to offers." actions={<DriveDialog departments={departments} />} />
      {drives.length === 0 ? <EmptyState icon={Megaphone} title="No drives yet" description="Create your first campus placement drive." /> : (
        <Card><Table>
          <THead><TR><TH>Drive</TH><TH>Date</TH><TH>Status</TH><TH>Companies</TH><TH>Registered</TH><TH>Applications</TH></TR></THead>
          <TBody>{drives.map((d) => (
            <TR key={d.id}>
              <TD><Link href={`/college/drives/${d.id}`} className="font-medium hover:text-primary">{d.title}</Link><div className="text-xs text-muted-foreground">{d.venue}</div></TD>
              <TD>{formatDate(d.driveDate)}</TD>
              <TD><StatusBadge status={d.status} /></TD>
              <TD>{d.companies.length}</TD>
              <TD>{d._count.registrations}</TD>
              <TD>{d._count.applications}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
      )}
    </>
  );
}

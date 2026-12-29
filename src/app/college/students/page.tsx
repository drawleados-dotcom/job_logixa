import Link from "next/link";
import { requirePortal } from "@/lib/auth/current";
import { listCollegeStudents, collegeOptions, STUDENTS_PAGE_SIZE } from "@/lib/services/college";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { reviewLinkAction, resendInviteAction } from "@/server/actions/college";
import { AddStudentDialog, ImportDialog } from "./forms";
import { GraduationCap, Download } from "lucide-react";
import { listParams, wholeNumber } from "@/lib/list-params";
import { PlacementStatus } from "@prisma/client";

export default async function CollegeStudents({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { link: ["VERIFIED", "PENDING"], placement: PlacementStatus, year: wholeNumber, maxBacklogs: wholeNumber });
  const actor = await requirePortal("COLLEGE");
  const [res, opts] = await Promise.all([listCollegeStudents(actor, { ...sp, page: pageParam(sp.page) }), collegeOptions(actor!.org!.id)]);
  return (
    <>
      <PageHeader title="Students" description={`${res.total} student record(s)`} actions={<>
        <Button asChild variant="outline"><a href="/api/export/college-students"><Download /> Placement report CSV</a></Button>
        <ImportDialog />
        <AddStudentDialog departments={opts.departments} courses={opts.courses} />
      </>} />
      <FilterBar action="/college/students">
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Name, email, roll no." />
        <FilterSelect label="Department" name="department" defaultValue={sp.department} options={opts.departments.map((d) => ({ value: d.id, label: d.code }))} />
        <FilterInput label="Graduation year" name="year" type="number" defaultValue={sp.year} className="max-w-[140px]" />
        <FilterInput label="Skill" name="skill" defaultValue={sp.skill} className="max-w-[140px]" />
        <FilterSelect label="Placement" name="placement" defaultValue={sp.placement} options={[{ value: "PLACED", label: "Placed" }, { value: "UNPLACED", label: "Unplaced" }, { value: "OPTED_OUT", label: "Opted out" }]} />
        <FilterSelect label="Eligible" name="eligible" defaultValue={sp.eligible} options={[{ value: "yes", label: "Eligible" }, { value: "no", label: "Not eligible" }]} />
        <FilterSelect label="Verification" name="link" defaultValue={sp.link} options={[{ value: "VERIFIED", label: "Verified" }, { value: "PENDING", label: "Pending" }]} />
        <FilterInput label="Min CGPA" name="minCgpa" type="number" step="0.1" defaultValue={sp.minCgpa} className="max-w-[110px]" />
        <FilterInput label="Max backlogs" name="maxBacklogs" type="number" min={0} defaultValue={sp.maxBacklogs} className="max-w-[110px]" />
        <FilterSelect label="Academics" name="academics" defaultValue={sp.academics} options={[{ value: "verified", label: "Verified" }, { value: "unverified", label: "Not verified" }]} />
      </FilterBar>
      {res.total === 0 ? <EmptyState icon={GraduationCap} title="No students found" description="Add students manually, import a CSV/Excel file, or wait for students to request verification." /> : (
        <Card>
          <Table>
            <THead><TR><TH>Student</TH><TH>Roll no.</TH><TH>Dept</TH><TH>Batch</TH><TH>CGPA</TH><TH>Eligible</TH><TH>Placement</TH><TH>Account</TH><TH></TH></TR></THead>
            <TBody>{res.items.map((s) => (
              <TR key={s.id}>
                <TD><Link href={`/college/students/${s.id}`} className="font-medium hover:text-primary">{s.user.name}</Link><div className="text-xs text-muted-foreground">{s.user.email}</div></TD>
                <TD>{s.rollNumber ?? "—"}</TD>
                <TD>{s.department?.code ?? "—"}</TD>
                <TD>{s.graduationYear ?? "—"}</TD>
                <TD>{s.cgpa?.toString() ?? "—"}</TD>
                <TD>{s.placementEligible ? "Yes" : "No"}</TD>
                <TD><StatusBadge status={s.placementStatus} /></TD>
                <TD>{s.collegeLinkStatus === "PENDING" ? <StatusBadge status="PENDING" label="Needs verification" /> : <StatusBadge status={s.user.status} />}</TD>
                <TD><div className="flex gap-1">
                  {s.collegeLinkStatus === "PENDING" && <><ActionButton size="sm" action={reviewLinkAction.bind(null, s.id, true)}>Verify</ActionButton><ActionButton size="sm" variant="outline" action={reviewLinkAction.bind(null, s.id, false)}>Reject</ActionButton></>}
                  {s.user.status === "INVITED" && <ActionButton size="sm" variant="ghost" action={resendInviteAction.bind(null, s.id)}>Resend invite</ActionButton>}
                </div></TD>
              </TR>
            ))}</TBody>
          </Table>
          <Pagination page={res.page} pageSize={STUDENTS_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/college/students" />
        </Card>
      )}
    </>
  );
}

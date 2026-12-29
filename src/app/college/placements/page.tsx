import Link from "next/link";
import { BadgeCheck, CalendarClock, Trophy } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { collegeOptions } from "@/lib/services/college";
import { collegeUpcomingInterviews, listCollegePlacements } from "@/lib/services/placements";
import { PLACEMENT_ROLES } from "@/lib/permissions";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterSelect, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { verifyPlacementAction } from "@/server/actions/college";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { listParams, wholeNumber } from "@/lib/list-params";

/** Offer, joining and interview tracking for the college's students; placement verification (WF-09). */
export default async function CollegePlacements({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { year: wholeNumber });
  const actor = await requirePortal("COLLEGE");
  const [rows, interviews, opts] = await Promise.all([listCollegePlacements(actor, sp), collegeUpcomingInterviews(actor), collegeOptions(actor!.org!.id)]);
  const canVerify = PLACEMENT_ROLES.includes(actor!.memberRole!);
  const joined = rows.filter((r) => r.stage === "HIRED");
  return (
    <>
      <PageHeader title="Offers, joining & placements" description="Offers your students received, who has joined, and placement verification. Covers campus-drive applications and students who share their applications with the college." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Offers (listed)" value={rows.length} icon={Trophy} />
        <KpiCard label="Awaiting response" value={rows.filter((r) => r.offer?.status === "SENT").length} tone="warning" />
        <KpiCard label="Joined" value={joined.length} tone="success" />
        <KpiCard label="Awaiting verification" value={joined.filter((r) => !r.placementVerifiedAt).length} icon={BadgeCheck} tone="warning" href="/college/placements?status=unverified" />
      </div>
      <FilterBar action="/college/placements">
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={[{ value: "pending", label: "Offer pending" }, { value: "accepted", label: "Accepted, not joined" }, { value: "joined", label: "Joined" }, { value: "unverified", label: "Joined, not verified" }]} />
        <FilterSelect label="Department" name="department" defaultValue={sp.department} options={opts.departments.map((d) => ({ value: d.id, label: d.code }))} />
        <FilterSelect label="Batch" name="year" defaultValue={sp.year} options={[...new Set(rows.map((r) => r.student.graduationYear).filter(Boolean))].map((y) => ({ value: String(y), label: String(y) }))} />
      </FilterBar>
      {rows.length === 0 ? <EmptyState icon={Trophy} title="No offers to show" description="Offers appear here when your students receive them through campus drives, or when they share their applications with you." /> : (
        <Card className="mb-6"><Table>
          <THead><TR><TH>Student</TH><TH>Company · role</TH><TH>Offer</TH><TH>Joining</TH><TH>Status</TH><TH>Placement</TH></TR></THead>
          <TBody>{rows.map((r) => (
            <TR key={r.id}>
              <TD><Link href={`/college/students/${r.student.id}`} className="font-medium hover:text-primary">{r.student.user.name}</Link><div className="text-xs text-muted-foreground">{r.student.department?.code} · {r.student.graduationYear}{r.drive && ` · ${r.drive.title}`}</div></TD>
              <TD>{r.job.org.name}<div className="text-xs text-muted-foreground">{r.job.title}</div></TD>
              <TD>{r.offer ? formatMoney(r.offer.salary, r.offer.currency) : "—"}<div className="text-xs text-muted-foreground">{r.job.employmentType === "INTERNSHIP" ? "per month" : "per year"} · sent {formatDate(r.offer?.sentAt)}</div></TD>
              <TD>{r.offer?.joinedAt ? <span className="text-success">Joined {formatDate(r.offer.joinedAt)}</span> : formatDate(r.offer?.joiningDate)}</TD>
              <TD><StatusBadge status={r.stage === "HIRED" ? "HIRED" : r.offer?.status ?? r.stage} label={r.stage === "HIRED" ? "Joined" : undefined} /></TD>
              <TD>{r.placementVerifiedAt ? <span className="inline-flex items-center gap-1 text-sm text-success"><BadgeCheck className="h-4 w-4" /> Verified {formatDate(r.placementVerifiedAt)}</span>
                : r.stage === "HIRED" && canVerify ? <ActionButton size="sm" confirm="Confirm this student joined and record the placement?" action={verifyPlacementAction.bind(null, r.id)}>Verify placement</ActionButton>
                : <span className="text-xs text-muted-foreground">—</span>}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
      )}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4" /> Upcoming interviews</CardTitle></CardHeader>
        <CardContent>
          {interviews.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming interviews for your students.</p> : (
            <Table><THead><TR><TH>When</TH><TH>Student</TH><TH>Company · role</TH><TH>Mode</TH></TR></THead>
              <TBody>{interviews.map((i) => <TR key={i.id}><TD>{formatDateTime(i.scheduledAt)}</TD><TD>{i.application.student.user.name}</TD><TD>{i.application.job.org.name} · {i.application.job.title}</TD><TD>{i.mode.toLowerCase()}{i.venue && ` · ${i.venue}`}</TD></TR>)}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

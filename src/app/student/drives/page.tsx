import Link from "next/link";
import { getActor } from "@/lib/auth/current";
import { listDrivesForStudent } from "@/lib/services/drives";
import { studentAnnouncements } from "@/lib/services/announcements";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, timeAgo } from "@/lib/utils";
import { Megaphone } from "lucide-react";

/** College and Logixa announcements (shown only when there are some). */
function Announcements({ items }: { items: Awaited<ReturnType<typeof studentAnnouncements>> }) {
  if (items.length === 0) return null;
  return (
    <Card className="mb-6">
      <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" /> Placement announcements</CardTitle></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {items.map((a) => (
          <div key={a.id} className="rounded-lg border p-3">
            <div className="text-sm font-medium">{a.title}</div>
            <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
            <div className="mt-1 text-[11px] text-muted-foreground">{a.org?.name ?? "Logixa"} · {timeAgo(a.createdAt)}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function StudentDrives() {
  const actor = await getActor();
  const [{ student, drives }, announcements] = await Promise.all([listDrivesForStudent(actor), studentAnnouncements(actor, 10)]);
  if (student.collegeLinkStatus !== "VERIFIED")
    return (<><PageHeader title="Placement Drives" /><Announcements items={announcements} /><EmptyState icon={Megaphone} title="Campus drives need a verified college" description={student.collegeLinkStatus === "PENDING" ? "Your college hasn't verified you yet." : "Add your college in My Profile → Academic to request verification."} action={<Link href="/student/profile?tab=academic" className="text-sm font-medium text-primary">Go to profile →</Link>} /></>);
  return (
    <>
      <PageHeader title="Placement Drives" description="Campus recruitment drives and announcements from your college." />
      <Announcements items={announcements} />
      {drives.length === 0 ? <EmptyState icon={Megaphone} title="No drives yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {drives.map((d) => (
            <Link key={d.id} href={`/student/drives/${d.id}`}>
              <Card className="h-full p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{d.title}</h3><StatusBadge status={d.status} /></div>
                <p className="mt-1 text-sm text-muted-foreground">{formatDate(d.driveDate)}{d.venue && ` · ${d.venue}`}</p>
                <p className="mt-2 text-sm">{d.companies.map((c) => c.company.name).join(", ") || "Companies to be announced"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {d.registered ? <Badge variant="success">Registered</Badge> : d.eligibility.eligible ? <Badge>Eligible</Badge> : <Badge variant="destructive" title={d.eligibility.reasons.join("; ")}>Not eligible</Badge>}
                  {d.registrationDeadline && <Badge variant="outline">Register by {formatDate(d.registrationDeadline)}</Badge>}
                  <Badge variant="secondary">{d._count.registrations} registered</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

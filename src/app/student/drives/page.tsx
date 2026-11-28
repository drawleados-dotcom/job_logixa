import Link from "next/link";
import { getActor } from "@/lib/auth/current";
import { listDrivesForStudent } from "@/lib/services/drives";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Megaphone } from "lucide-react";

export default async function StudentDrives() {
  const { student, drives } = await listDrivesForStudent(await getActor());
  if (student.collegeLinkStatus !== "VERIFIED")
    return (<><PageHeader title="Placement Drives" /><EmptyState icon={Megaphone} title="Campus drives need a verified college" description={student.collegeLinkStatus === "PENDING" ? "Your college hasn't verified you yet." : "Add your college in My Profile → Academic to request verification."} action={<Link href="/student/profile?tab=academic" className="text-sm font-medium text-primary">Go to profile →</Link>} /></>);
  return (
    <>
      <PageHeader title="Placement Drives" description="Campus recruitment drives from your college." />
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

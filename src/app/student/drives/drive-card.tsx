import Link from "next/link";
import type { listDrivesForStudent } from "@/lib/services/drives";
import { StatusBadge } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

/** A campus drive as the student sees it: date, companies, and whether they can register or already have. */
export function DriveCard({ drive: d }: { drive: Awaited<ReturnType<typeof listDrivesForStudent>>["drives"][number] }) {
  return (
    <Link href={`/student/drives/${d.id}`}>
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
  );
}

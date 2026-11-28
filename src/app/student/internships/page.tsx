import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, EmptyState, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { formatDate, timeAgo } from "@/lib/utils";
import { Layers, Download } from "lucide-react";
import Link from "next/link";
import { ProgressUpdate } from "@/components/forms/internship-update";

export default async function StudentInternships() {
  const actor = await getActor();
  const items = await db.internshipPlacement.findMany({
    where: { studentId: actor!.studentId! },
    include: { updates: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 }, college: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const certs = await Promise.all(items.map((i) => (i.certificateKey ? privateUrl(i.certificateKey, `internship-certificate-${i.id}.pdf`) : null)));
  return (
    <>
      <PageHeader title="Internships" description="Internships you've been hired for or that your college recorded." actions={<Button asChild variant="outline"><Link href="/student/jobs?type=INTERNSHIP">Browse internships</Link></Button>} />
      {items.length === 0 ? <EmptyState icon={Layers} title="No internships yet" description="When you're hired for an internship, it'll be tracked here with progress and your certificate." /> : (
        <div className="space-y-4">
          {items.map((i, idx) => (
            <Card key={i.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle>{i.title}</CardTitle><p className="text-sm text-muted-foreground">{i.companyName}{i.college && ` · tracked by ${i.college.name}`}</p></div><StatusBadge status={i.status} /></CardHeader>
              <CardContent className="space-y-4">
                <DL items={[["Start", formatDate(i.startDate)], ["End", formatDate(i.endDate)], ["Mentor", i.mentorName], ["Completed", formatDate(i.completedAt)]]} />
                <div className="flex items-center gap-3"><Progress value={i.progress} className="max-w-xs" /><span className="text-sm">{i.progress}%</span></div>
                {certs[idx] && <Button asChild size="sm"><a href={certs[idx]!}><Download /> Completion certificate</a></Button>}
                {["APPROVED", "ONGOING"].includes(i.status) && <ProgressUpdate id={i.id} kinds={["PROGRESS", "NOTE"]} />}
                {i.updates.length > 0 && <ul className="space-y-2 border-t pt-3">{i.updates.map((u) => <li key={u.id} className="text-sm"><span className="font-medium">{u.author?.name ?? "System"}</span> <span className="text-xs text-muted-foreground">· {u.kind.replace("_", " ").toLowerCase()} · {timeAgo(u.createdAt)}</span><p>{u.body}{u.progress != null && ` (${u.progress}%)`}{u.rating && ` · ${"★".repeat(u.rating)}`}</p></li>)}</ul>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

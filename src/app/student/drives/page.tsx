import Link from "next/link";
import { requirePortal } from "@/lib/auth/current";
import { listDrivesForStudent } from "@/lib/services/drives";
import { studentAnnouncements } from "@/lib/services/announcements";
import { PageHeader, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { timeAgo } from "@/lib/utils";
import { Megaphone } from "lucide-react";
import { DriveCard } from "./drive-card";

/** The college's announcements (shown only when there are some). */
function Announcements({ items }: { items: Awaited<ReturnType<typeof studentAnnouncements>> }) {
  if (items.length === 0) return null;
  return (
    <Card className="mb-6">
      <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" /> Placement announcements</CardTitle></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {items.map((a) => (
          <div key={a.id} className="rounded-2xl border p-3">
            <div className="text-sm font-medium">{a.title}</div>
            <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
            <div className="mt-1 text-[11px] text-muted-foreground">{a.org?.name} · {timeAgo(a.createdAt)}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function StudentDrives() {
  const actor = await requirePortal("STUDENT");
  const [{ student, drives }, announcements] = await Promise.all([listDrivesForStudent(actor), studentAnnouncements(actor, 10)]);
  if (student.collegeLinkStatus !== "VERIFIED")
    return (<><PageHeader title="Campus drives" compact /><EmptyState icon={Megaphone} title="Campus drives need a verified college" description={student.collegeLinkStatus === "PENDING" ? "Your college hasn't verified you yet." : "Add your college in My profile → Academic to request verification."} action={<Link href="/student/profile#academic" className="text-sm font-medium text-primary">Go to profile →</Link>} /></>);
  return (
    <>
      <PageHeader title="Campus drives" compact description="Campus recruitment drives and announcements from your college." />
      <Announcements items={announcements} />
      {drives.length === 0 ? <EmptyState icon={Megaphone} title="No drives yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {drives.map((d) => (
            <DriveCard key={d.id} drive={d} />
          ))}
        </div>
      )}
    </>
  );
}

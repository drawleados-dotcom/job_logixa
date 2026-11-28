import Link from "next/link";
import { GraduationCap, School, CheckCircle2, UserX, Megaphone, Layers, Handshake, Percent, UserCheck, Clock } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { collegeDashboard, collegeAnalytics } from "@/lib/services/analytics";
import { PageHeader, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarsChart } from "@/components/app/charts";
import { formatDateTime, timeAgo } from "@/lib/utils";

export default async function CollegeDashboard() {
  const actor = await getActor();
  const [d, a] = await Promise.all([collegeDashboard(actor), collegeAnalytics(actor)]);
  return (
    <>
      <PageHeader title={actor!.org!.name} description="Placement operations overview — live figures." actions={<><Button asChild variant="outline"><Link href="/college/students">Students</Link></Button><Button asChild><Link href="/college/drives">Placement drives</Link></Button></>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Total students" value={d.total} icon={GraduationCap} href="/college/students" />
        <KpiCard label="Departments" value={d.departments} icon={School} href="/college/departments" />
        <KpiCard label="Placement eligible" value={d.eligible} icon={UserCheck} href="/college/students?eligible=yes" />
        <KpiCard label="Placed" value={d.placed} icon={CheckCircle2} tone="success" href="/college/students?placement=PLACED" />
        <KpiCard label="Unplaced" value={d.unplaced} icon={UserX} tone="warning" href="/college/students?placement=UNPLACED" />
        <KpiCard label="Placement %" value={`${d.placementPct}%`} hint="placed ÷ eligible" icon={Percent} href="/college/analytics" />
        <KpiCard label="Active drives" value={d.activeDrives} icon={Megaphone} href="/college/drives" />
        <KpiCard label="Internship opportunities" value={d.internships} icon={Layers} href="/college/internships" />
        <KpiCard label="Partner companies" value={d.partners} icon={Handshake} href="/college/partnerships" />
        <KpiCard label="Pending verification" value={d.pending} icon={Clock} tone={d.pending ? "warning" : "default"} href="/college/students?link=PENDING" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Department-wise placements</CardTitle></CardHeader><CardContent><BarsChart data={a.byDepartment} series={[{ key: "placed", label: "Placed" }, { key: "unplaced", label: "Unplaced" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Upcoming events</CardTitle></CardHeader><CardContent className="space-y-3">
          {d.upcomingEvents.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming events.</p> : d.upcomingEvents.map((e) => <Link key={e.id} href={`/college/events/${e.id}`} className="block rounded-lg border p-3 hover:bg-muted/40"><div className="text-sm font-medium">{e.title}</div><div className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)} · {e._count.registrations} registered</div></Link>)}
        </CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2">
        {d.recent.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : d.recent.map((r) => <div key={r.id} className="text-sm"><div>{r.summary}</div><div className="text-xs text-muted-foreground">{r.actor?.name ?? "System"} · {timeAgo(r.createdAt)}</div></div>)}
      </CardContent></Card>
    </>
  );
}

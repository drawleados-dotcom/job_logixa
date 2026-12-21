import Link from "next/link";
import { CalendarDays, GraduationCap, School, CheckCircle2, UserX, Megaphone, Layers, Handshake, UserCheck, Clock } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { collegeDashboard, collegeAnalytics } from "@/lib/services/analytics";
import { PageHeader, KpiCard } from "@/components/app/page";
import { ActivityFeed, HatchRows, Spotlight } from "@/components/app/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export default async function CollegeDashboard() {
  const actor = await requirePortal("COLLEGE");
  const [d, a] = await Promise.all([collegeDashboard(actor), collegeAnalytics(actor)]);
  return (
    <>
      <PageHeader title={actor!.org!.name} crumb="Dashboard" description="Placement operations overview. Live figures."
        actions={<><Button asChild variant="outline"><Link href="/college/students">Students</Link></Button><Button asChild variant="accent"><Link href="/college/drives">Placement drives</Link></Button></>} />
      <div className="grid gap-4 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <Spotlight label="Placement rate" value={`${d.placementPct}%`} hint="Placed students ÷ placement-eligible students" href="/college/analytics">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-brand-teal px-3 py-1 font-medium">{d.placed} placed</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{d.unplaced} unplaced</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{d.eligible} eligible</span>
          </div>
        </Spotlight>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard label="Total students" value={d.total} icon={GraduationCap} href="/college/students" />
          <KpiCard label="Placed" value={d.placed} icon={CheckCircle2} tone="success" href="/college/students?placement=PLACED" />
          <KpiCard label="Unplaced" value={d.unplaced} icon={UserX} tone="warning" href="/college/students?placement=UNPLACED" />
          <KpiCard label="Placement eligible" value={d.eligible} icon={UserCheck} href="/college/students?eligible=yes" />
          <KpiCard label="Active drives" value={d.activeDrives} icon={Megaphone} href="/college/drives" />
          <KpiCard label="Pending verification" value={d.pending} icon={Clock} tone={d.pending ? "warning" : "default"} href="/college/students?link=PENDING" />
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <KpiCard label="Departments" value={d.departments} icon={School} href="/college/departments" />
        <KpiCard label="Internship opportunities" value={d.internships} icon={Layers} href="/college/internships" />
        <KpiCard label="Partner companies" value={d.partners} icon={Handshake} href="/college/partnerships" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Placed students by department</CardTitle><Link href="/college/analytics" className="text-xs font-semibold text-brand-teal hover:underline">Full analytics</Link></CardHeader>
          <CardContent><HatchRows rows={a.byDepartment.map((r) => ({ name: r.name, value: r.placed }))} empty="No placements recorded yet." /></CardContent>
        </Card>
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Upcoming events</CardTitle></CardHeader><CardContent className="space-y-2.5">
          {d.upcomingEvents.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming events.</p> : d.upcomingEvents.map((e) => (
            <Link key={e.id} href={`/college/events/${e.id}`} className="flex items-center gap-3 rounded-2xl bg-muted/70 p-3 transition-colors hover:bg-muted">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary"><CalendarDays className="h-4 w-4" /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.title}</span><span className="text-xs text-muted-foreground">{formatDateTime(e.startsAt)} · {e._count.registrations} registered</span></span>
            </Link>
          ))}
        </CardContent></Card>
      </div>
      <Card className="mt-5"><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent><ActivityFeed items={d.recent} /></CardContent></Card>
    </>
  );
}

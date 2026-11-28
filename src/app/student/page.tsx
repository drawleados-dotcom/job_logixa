import Link from "next/link";
import { Briefcase, CalendarClock, CheckCircle2, ClipboardList, Star, Trophy } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { studentDashboard } from "@/lib/services/analytics";
import { PageHeader, KpiCard, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DonutChart } from "@/components/app/charts";
import { STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { formatDateTime, formatSalaryRange, timeAgo } from "@/lib/utils";

export default async function StudentDashboard() {
  const actor = await getActor();
  const d = await studentDashboard(actor);
  return (
    <>
      <PageHeader title={`Welcome back, ${actor!.name.split(" ")[0]}`} description={d.college ? `${d.college}${d.collegeLinkStatus === "PENDING" ? " · verification pending" : ""}` : "Independent candidate"} actions={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
      {d.hired && <div className="mb-4 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">🎉 Congratulations — you&apos;ve been hired! Your placement status is <b>{d.placementStatus.toLowerCase()}</b>.</div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Applications" value={d.total} icon={ClipboardList} href="/student/applications" />
        <KpiCard label="Active" value={d.active} icon={Briefcase} href="/student/applications" />
        <KpiCard label="Shortlisted+" value={d.shortlisted} icon={Star} tone="success" />
        <KpiCard label="Upcoming interviews" value={d.upcomingInterviews.length} icon={CalendarClock} href="/student/interviews" tone="warning" />
        <KpiCard label="Offers" value={d.offers} icon={Trophy} href="/student/offers" tone="success" />
        <KpiCard label="Status" value={d.hired ? "Hired" : d.placementStatus === "PLACED" ? "Placed" : "Searching"} icon={CheckCircle2} tone={d.hired ? "success" : "default"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Profile completion</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-end justify-between"><span className="text-3xl font-semibold">{d.completion.percent}%</span><Link href="/student/profile" className="text-sm text-primary hover:underline">Complete profile</Link></div>
            <Progress value={d.completion.percent} />
            {d.completion.missing.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{d.completion.missing.slice(0, 8).map((m) => <Badge key={m} variant="secondary">{m}</Badge>)}</div>}
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Applications by stage</CardTitle></CardHeader>
          <CardContent><DonutChart data={d.byStage.map((s) => ({ name: STUDENT_STAGE_LABEL[s.name as StudentStage], value: s.value }))} /></CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Upcoming interviews</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {d.upcomingInterviews.length === 0 ? <p className="text-sm text-muted-foreground">No interviews scheduled.</p> : d.upcomingInterviews.map((iv) => (
              <Link key={iv.id} href="/student/interviews" className="block rounded-lg border p-3 hover:bg-muted/40">
                <div className="text-sm font-medium">{iv.application.job.title}</div>
                <div className="text-xs text-muted-foreground">{iv.application.job.org.name} · {formatDateTime(iv.scheduledAt)}</div>
                {!iv.candidateConfirmed && <Badge variant="warning" className="mt-1">Confirm attendance</Badge>}
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recommended for you</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.recommended.length === 0 ? <EmptyState title="No recommendations yet" description="Add skills and preferred roles to your profile to get matched jobs." /> : d.recommended.map((j) => (
              <Link key={j.id} href={`/student/jobs/${j.id}`} className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{j.title}</div>
                  <div className="truncate text-xs text-muted-foreground">{j.org.name} · {j.location} · {j.employmentType === "INTERNSHIP" ? `Stipend ${formatSalaryRange(j.stipend, null)}` : formatSalaryRange(j.salaryMin, j.salaryMax, j.currency)}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={j.match >= 50 ? "success" : "secondary"}>{j.match}% match</Badge>
                  {!j.eligibility.eligible && <span className="text-[11px] text-destructive">Not eligible</span>}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {d.recent.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet — apply to a job to get started.</p> : d.recent.map((n) => (
              <Link key={n.id} href={n.link ?? "#"} className="flex gap-3 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-muted-foreground/30" : "bg-primary"}`} />
                <div className="min-w-0"><div className="font-medium">{n.title}</div>{n.body && <div className="line-clamp-1 text-xs text-muted-foreground">{n.body}</div>}<div className="text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</div></div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

import Link from "next/link";
import { Award, Briefcase, CalendarClock, CheckCircle2, ClipboardList, Megaphone, Smartphone, Star, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { studentAnnouncements } from "@/lib/services/announcements";
import { pay } from "@/components/site/job-card";
import { getActor } from "@/lib/auth/current";
import { studentDashboard } from "@/lib/services/analytics";
import { PageHeader, KpiCard, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DonutChart } from "@/components/app/charts";
import { STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { formatDate, formatDateTime, humanize, timeAgo } from "@/lib/utils";

export default async function StudentDashboard() {
  const actor = await getActor();
  const [d, announcements, certs, achievements, completedInternships, eventCerts] = await Promise.all([
    studentDashboard(actor),
    studentAnnouncements(actor, 5),
    db.certification.findMany({ where: { studentId: actor!.studentId! }, orderBy: { issuedOn: "desc" }, take: 4 }),
    db.achievement.count({ where: { studentId: actor!.studentId! } }),
    db.internshipPlacement.count({ where: { studentId: actor!.studentId!, status: "COMPLETED" } }),
    db.eventRegistration.count({ where: { studentId: actor!.studentId!, certificateIssuedAt: { not: null } } }),
  ]);
  return (
    <>
      <PageHeader title={`Welcome back, ${actor!.name.split(" ")[0]}`} description={d.college ? `${d.college}${d.collegeLinkStatus === "PENDING" ? " · verification pending" : ""}` : "Independent candidate"} actions={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
      {!actor!.phoneVerified && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <span className="flex items-center gap-2"><Smartphone className="h-4 w-4" /> Verify your mobile number so employers and your college can reach you.</span>
          <Button asChild size="sm" variant="outline"><Link href="/student/settings#mobile">Verify now</Link></Button>
        </div>
      )}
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
          <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" /> Placement announcements</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {announcements.length === 0 ? <p className="text-sm text-muted-foreground">No announcements. Drive notices from your college will appear here.</p> : announcements.map((a) => (
              <div key={a.id} className="rounded-lg border p-3">
                <div className="text-sm font-medium">{a.title}</div>
                <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
                <div className="mt-1 text-[11px] text-muted-foreground">{a.org?.name ?? "Logixa"} · {timeAgo(a.createdAt)}</div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Award className="h-4 w-4 text-primary" /> Certifications & achievements</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-lg bg-muted/50 p-2"><div className="text-xl font-semibold">{certs.length + eventCerts}</div><div className="text-xs text-muted-foreground">certificates</div></div>
              <div className="rounded-lg bg-muted/50 p-2"><div className="text-xl font-semibold">{achievements}</div><div className="text-xs text-muted-foreground">achievements</div></div>
              <div className="rounded-lg bg-muted/50 p-2"><div className="text-xl font-semibold">{completedInternships}</div><div className="text-xs text-muted-foreground">internships done</div></div>
            </div>
            {certs.length > 0 ? <ul className="space-y-1 text-sm">{certs.map((c) => <li key={c.id} className="flex justify-between gap-2"><span className="truncate">{c.name}</span><span className="shrink-0 text-xs text-muted-foreground">{c.issuer ?? ""} {c.issuedOn ? formatDate(c.issuedOn, "MMM yyyy") : ""}</span></li>)}</ul>
              : <p className="text-sm text-muted-foreground">Add certifications to strengthen your profile. <Link href="/student/profile?tab=certifications" className="text-primary hover:underline">Add one</Link></p>}
            <p className="text-xs text-muted-foreground">Assessments, training programs and live projects arrive in the next release.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recommended jobs & internships</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.recommended.length === 0 ? <EmptyState title="No recommendations yet" description="Add skills and preferred roles to your profile to get matched jobs." /> : d.recommended.map((j) => (
              <Link key={j.id} href={`/student/jobs/${j.id}`} className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{j.title}</div>
                  <div className="truncate text-xs text-muted-foreground"><Badge variant="outline" className="mr-1 px-1 py-0 text-[10px]">{humanize(j.employmentType)}</Badge>{j.org.name} · {j.location} · {pay(j)}</div>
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

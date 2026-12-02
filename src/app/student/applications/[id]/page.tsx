import Link from "next/link";
import { notFound } from "next/navigation";
import { getActor } from "@/lib/auth/current";
import { getStudentApplication } from "@/lib/services/applications";
import { NotFoundError } from "@/lib/errors";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ROUND_LABEL } from "@/lib/constants";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { WithdrawButton } from "./withdraw";

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  let data;
  try { data = await getStudentApplication(await getActor(), (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, studentStage } = data;
  const canWithdraw = !["HIRED", "WITHDRAWN", "REJECTED"].includes(app.stage);
  return (
    <>
      <PageHeader title={app.job.title} description={app.job.org.name} back={{ href: "/student/applications", label: "My applications" }}
        actions={<><StatusBadge status={studentStage} className="text-sm" />{canWithdraw && <WithdrawButton id={app.id} />}</>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-6">
                {app.history.map((h, i) => (
                  <li key={h.id}>
                    <span className={`absolute -left-[7px] mt-1 h-3 w-3 rounded-full border-2 border-background ${i === app.history.length - 1 ? "bg-primary" : "bg-muted-foreground/40"}`} />
                    <div className="text-sm font-medium">{h.label}</div>
                    <div className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Interviews</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {app.interviews.length === 0 ? <p className="text-sm text-muted-foreground">No interviews yet.</p> : app.interviews.map((iv) => (
                <div key={iv.id} className="rounded-2xl border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{ROUND_LABEL[iv.round]}</span><StatusBadge status={iv.status} /></div>
                  <div className="text-sm text-muted-foreground">{formatDateTime(iv.scheduledAt)} · {iv.durationMinutes} min · {iv.mode.toLowerCase()}</div>
                  {iv.feedback.map((f) => (
                    <div key={f.id} className="mt-2 rounded-md bg-muted/50 p-2 text-sm">
                      <div className="font-medium">Feedback shared · {f.score}/10</div>
                      {f.strengths && <div><b>Strengths:</b> {f.strengths}</div>}
                      {f.weaknesses && <div><b>To improve:</b> {f.weaknesses}</div>}
                      {f.comments && <div>{f.comments}</div>}
                    </div>
                  ))}
                </div>
              ))}
              {app.interviews.some((i) => i.status === "SCHEDULED") && <Button asChild size="sm" variant="outline"><Link href="/student/interviews">Manage interviews</Link></Button>}
            </CardContent>
          </Card>
          {app.offer && app.offer.status !== "DRAFT" && (
            <Card><CardHeader><CardTitle>Offer</CardTitle></CardHeader><CardContent className="flex items-center justify-between">
              <div><div className="font-medium">{app.offer.title} · {formatMoney(app.offer.salary, app.offer.currency)}</div><div className="text-sm text-muted-foreground">Joining {formatDate(app.offer.joiningDate)}</div></div>
              <div className="flex items-center gap-2"><StatusBadge status={app.offer.status} /><Button asChild size="sm"><Link href="/student/offers">Open</Link></Button></div>
            </CardContent></Card>
          )}
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Your submission</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
            <DL className="sm:grid-cols-1" items={[["Applied", formatDateTime(app.appliedAt)], ["Resume", app.resume?.name ?? "—"], ["Source", app.source.replace("_", " ").toLowerCase()]]} />
            {app.coverLetter && <div><div className="text-xs text-muted-foreground">Cover letter</div><p className="whitespace-pre-line">{app.coverLetter}</p></div>}
            {app.answers.map((a) => <div key={a.id}><div className="text-xs text-muted-foreground">{a.question.question}</div><p>{a.answer}</p></div>)}
          </CardContent></Card>
          <Button asChild variant="outline" className="w-full"><Link href={`/student/jobs/${app.jobId}`}>View job posting</Link></Button>
        </div>
      </div>
    </>
  );
}

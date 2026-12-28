import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MessageSquare } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { getStudentApplication } from "@/lib/services/applications";
import { NotFoundError } from "@/lib/errors";
import { PageHeader, StatusBadge, StudentStageBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ROUND_LABEL, STUDENT_STAGE_LABEL, STUDENT_STAGES, STUDENT_STEP_LABEL, type StudentStage } from "@/lib/constants";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { WithdrawButton } from "./withdraw";

const PROGRESS_STAGES = STUDENT_STAGES.filter((stage) => !["SAVED", "REJECTED", "WITHDRAWN"].includes(stage));

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  let data;
  try { data = await getStudentApplication(await requirePortal("STUDENT"), (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, studentStage } = data;
  const currentProgressIndex = PROGRESS_STAGES.indexOf(studentStage as StudentStage);
  const canWithdraw = !["HIRED", "WITHDRAWN", "REJECTED"].includes(app.stage);
  return (
    <>
      <PageHeader title={app.job.title} description={app.job.org.name} back={{ href: "/student/applications", label: "My applications" }}
        actions={<><StudentStageBadge stage={studentStage} className="text-sm" /><Button asChild variant="outline"><Link href={`/student/inbox/${app.id}`}><MessageSquare /> Message employer</Link></Button>{canWithdraw && <WithdrawButton id={app.id} />}</>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
            <CardContent>
              <ol>
                {PROGRESS_STAGES.map((stage, i) => {
                  const terminal = studentStage === "REJECTED" || studentStage === "WITHDRAWN";
                  const history = [...app.history].reverse().find((entry) => entry.label === STUDENT_STEP_LABEL[stage]);
                  const complete = studentStage === "HIRED" || i < currentProgressIndex || (terminal && Boolean(history));
                  const current = stage === studentStage;
                  return (
                    <li key={stage} className="relative min-h-14 pb-4 pl-8 last:min-h-0 last:pb-0">
                      {i < PROGRESS_STAGES.length - 1 && <span aria-hidden="true" className={`absolute bottom-0 left-[7px] top-3 w-px ${complete ? "bg-emerald-500/50" : "bg-border"}`} />}
                      <span className={`absolute left-0 top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 ${complete ? "border-emerald-600 bg-emerald-600 text-white" : current ? "border-primary bg-primary text-white" : "border-muted-foreground/35 bg-background"}`}>
                        {complete && <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />}
                        {current && !complete && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>
                      <div className={`text-sm font-medium ${!complete && !current ? "text-muted-foreground" : ""}`}>{(current ? STUDENT_STAGE_LABEL : STUDENT_STEP_LABEL)[stage]}</div>
                      <div className="text-xs text-muted-foreground">
                        {history ? formatDate(history.createdAt) : complete ? "Completed" : current ? "In progress" : terminal ? "Not reached" : "Upcoming"}
                      </div>
                    </li>
                  );
                })}
                {(studentStage === "REJECTED" || studentStage === "WITHDRAWN") && (
                  <li className="relative min-h-14 pl-8">
                    <span aria-hidden="true" className="absolute left-0 top-0.5 h-4 w-4 rounded-full border-2 border-destructive bg-destructive/10" />
                    <div className="text-sm font-medium text-destructive">{STUDENT_STAGE_LABEL[studentStage]}</div>
                    <div className="text-xs text-muted-foreground">{formatDate(app.history[app.history.length - 1]?.createdAt ?? app.appliedAt)}</div>
                  </li>
                )}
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
            <DL className="sm:grid-cols-1" items={[["Applied", formatDate(app.appliedAt)], ["Resume", app.resume?.name ?? "—"], ["Source", app.source.replace("_", " ").toLowerCase()]]} />
            {app.coverLetter && <div><div className="text-xs text-muted-foreground">Cover letter</div><p className="whitespace-pre-line">{app.coverLetter}</p></div>}
            {app.answers.map((a) => <div key={a.id}><div className="text-xs text-muted-foreground">{a.question.question}</div><p>{a.answer}</p></div>)}
          </CardContent></Card>
          <Button asChild variant="outline" className="w-full"><Link href={`/student/jobs/${app.jobId}`}>View job posting</Link></Button>
        </div>
      </div>
    </>
  );
}

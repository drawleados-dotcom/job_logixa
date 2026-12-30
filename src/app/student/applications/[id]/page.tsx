import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Video } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { getStudentApplication } from "@/lib/services/applications";
import { getThread } from "@/lib/services/inbox";
import { NotFoundError } from "@/lib/errors";
import { privateUrl } from "@/lib/storage";
import { confirmInterviewAction } from "@/server/actions/student";
import { ActionButton } from "@/components/app/action-button";
import { MessageBubble } from "@/components/app/inbox";
import { AutoRefresh, InboxComposer, ThreadScroll } from "@/components/app/inbox-client";
import { PageHeader, StatusBadge, StudentStageBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RESCHEDULE_REQUEST_CUTOFF_HOURS, ROUND_LABEL, STUDENT_STAGE_LABEL, STUDENT_STAGES, STUDENT_STEP_LABEL, type StudentStage } from "@/lib/constants";
import { formatDate, formatInTz, formatMoney, humanize } from "@/lib/utils";
import { RequestReschedule } from "../../interviews/request-reschedule";
import { ApplicationProgress, type ProgressStep } from "./progress";
import { WithdrawButton } from "./withdraw";
import { deadlinePassed } from "@/lib/job-status";

const PROGRESS_STAGES = STUDENT_STAGES.filter((stage) => !["SAVED", "REJECTED", "WITHDRAWN"].includes(stage));

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("STUDENT");
  const { id } = await params;
  let data, conversation;
  // The messages are read and answered on this page, so opening it marks them read, like the inbox does.
  try { data = await getStudentApplication(actor, id); conversation = await getThread(actor, id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, studentStage } = data;
  const currentProgressIndex = PROGRESS_STAGES.indexOf(studentStage as StudentStage);
  const { job } = app;
  const messages = conversation.thread.items.filter((item) => item.kind === "message");
  const now = new Date();
  const internship = job.employmentType === "INTERNSHIP";
  const terminal = studentStage === "REJECTED" || studentStage === "WITHDRAWN";
  const closed = terminal || studentStage === "HIRED";
  const reached = (stage: StudentStage) => [...app.history].reverse().find((entry) => entry.label === STUDENT_STEP_LABEL[stage]);

  // A closed application shows only the stages it got to, then how it ended.
  const steps: ProgressStep[] = PROGRESS_STAGES.filter((stage) => !terminal || stage === "APPLIED" || reached(stage)).map((stage, i) => {
    const current = stage === studentStage && !closed;
    const done = closed || i < currentProgressIndex;
    const at = reached(stage)?.createdAt ?? (stage === "APPLIED" ? app.appliedAt : null);
    return {
      label: (current ? STUDENT_STAGE_LABEL : STUDENT_STEP_LABEL)[stage],
      note: at && (done || current) ? formatDate(at) : done ? "Completed" : current ? "In progress" : "Upcoming",
      state: current ? "current" : done ? "done" : "upcoming",
    };
  });
  if (terminal) steps.push({ label: STUDENT_STAGE_LABEL[studentStage], note: formatDate(app.stageChangedAt), state: "closed" });

  const next = closed ? undefined : app.interviews.filter((i) => i.status === "SCHEDULED" && i.scheduledAt >= now).sort((a, b) => +a.scheduledAt - +b.scheduledAt)[0];
  const offer = app.offer && app.offer.status !== "DRAFT" ? app.offer : null;
  const offerOpen = offer?.status === "SENT" && (!offer.expiresAt || offer.expiresAt > now);
  const resumeUrl = app.resume ? await privateUrl(app.resume.fileKey) : null;
  // The posting of a closed job is no longer open to students.
  const posting = job.status === "PUBLISHED" && job.moderationStatus !== "REMOVED" && !deadlinePassed(job.deadline, now) ? `/student/jobs/${job.id}` : null;
  const explore = internship ? { href: "/student/internships", label: "Explore internships" } : { href: "/student/jobs", label: "Explore jobs" };
  const toMessages = { href: "#messages", label: "Open messages" };

  /** What the student can do now, or what they are waiting for, when no interview is coming up. */
  const action: { title: string; note: string; href: string; label: string } =
    offerOpen && !closed ? { title: "Respond to your offer", note: offer!.expiresAt ? `Open until ${formatDate(offer!.expiresAt)}.` : "Review the terms, then accept or decline.", href: "/student/offers", label: "View offer" }
    : studentStage === "HIRED" ? { title: "You're hired", note: `Congratulations on joining ${job.org.name}.`, href: "/student/offers", label: "View offer" }
    : closed ? { title: "This application is closed", note: "New opportunities are added often.", ...explore }
    : studentStage === "ASSESSMENT" ? { title: "Assessment", note: "The employer shares the test link or date in your messages.", ...toMessages }
    : studentStage === "SHORTLISTED" ? { title: "You're shortlisted", note: "The employer will confirm the next step.", ...toMessages }
    : studentStage === "INTERVIEW_COMPLETED" ? { title: "Waiting for the result", note: "The employer will update you after the interview.", ...toMessages }
    : studentStage === "SELECTED" ? { title: "You're selected", note: "The employer is preparing your offer.", ...toMessages }
    : studentStage === "OFFER_RECEIVED" ? { title: offer?.status === "ACCEPTED" ? "Offer accepted" : "Your offer", note: offer?.status === "ACCEPTED" ? `Joining ${formatDate(offer.joiningDate)}.` : "See where your offer stands.", href: "/student/offers", label: "View offer" }
    : { title: "Waiting for the employer", note: "Nothing to do for now. We'll notify you when your application moves.", ...explore };

  return (
    <>
      <PageHeader title={job.title} description={`${job.org.name} · ${internship ? "Internship" : "Job"} · ${job.location}`} back={{ href: "/student/applications", label: "My applications" }}
        actions={<><StudentStageBadge stage={studentStage} className="text-sm" />{!closed && <WithdrawButton id={app.id} />}</>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
          <CardContent><ApplicationProgress steps={steps} /></CardContent>
        </Card>

        <Card className="lg:order-1">
          <CardHeader><CardTitle>Next action</CardTitle></CardHeader>
          <CardContent>
            {next ? (
              <>
                <p className="font-medium">{ROUND_LABEL[next.round]}</p>
                <p className="mt-1 text-sm">{formatInTz(next.scheduledAt, next.timezone)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{next.durationMinutes} min · {humanize(next.mode)}{next.venue && ` · ${next.venue}`}</p>
                {next.instructions && <p className="mt-2 whitespace-pre-line break-words text-sm">{next.instructions}</p>}
                {next.rescheduleRequestedAt ? <p className="mt-2 text-sm font-medium text-warning">Reschedule requested. Waiting for the employer.</p>
                  : next.candidateConfirmed ? <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-brand-teal"><Check aria-hidden="true" className="h-4 w-4" />Attendance confirmed</p>
                  : <p className="mt-2 text-sm font-medium text-warning">Please confirm your attendance</p>}
                <div className="mt-4 grid gap-2">
                  {!next.candidateConfirmed && !next.rescheduleRequestedAt && <ActionButton className="w-full" action={confirmInterviewAction.bind(null, next.id)}>Confirm attendance</ActionButton>}
                  {next.meetingLink && <Button asChild variant={next.candidateConfirmed ? "default" : "outline"} className="w-full"><a href={next.meetingLink} target="_blank" rel="noreferrer"><Video /> Join meeting</a></Button>}
                  {+next.scheduledAt - +now >= RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000 && <RequestReschedule interviewId={next.id} current={formatInTz(next.scheduledAt, next.timezone)} pending={!!next.rescheduleRequestedAt} />}
                </div>
              </>
            ) : (
              <>
                <p className="font-medium">{action.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{action.note}</p>
                <Button asChild className="mt-4 w-full"><Link href={action.href}>{action.label}</Link></Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Submitted application</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <DL items={[["Applied", formatDate(app.appliedAt)], ["Last update", formatDate(app.stageChangedAt)], ["Resume", app.resume?.name ?? "No longer available"], ["Source", humanize(app.source)]]} />
            <div><div className="text-xs text-muted-foreground">Cover letter</div><p className="mt-1 whitespace-pre-line break-words">{app.coverLetter || "Not submitted"}</p></div>
            {app.answers.map((a) => <div key={a.id}><div className="text-xs text-muted-foreground">{a.question.question}</div><p className="mt-1 whitespace-pre-line break-words">{a.answer}</p></div>)}
            {(resumeUrl || posting) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {resumeUrl && <Button asChild size="sm" variant="outline"><a href={resumeUrl} target="_blank" rel="noreferrer">View submitted resume</a></Button>}
                {posting && <Button asChild size="sm" variant="outline"><Link href={posting}>View job posting</Link></Button>}
              </div>
            )}
          </CardContent>
        </Card>

        <Card id="messages" className="scroll-mt-24 overflow-hidden lg:order-2 lg:col-span-3">
          <AutoRefresh seconds={30} now={conversation.wasUnread} />
          <CardHeader><CardTitle>Messages</CardTitle></CardHeader>
          {messages.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">No messages yet. Write to the employer below.</p></CardContent> : (
            <ThreadScroll count={messages.length} className="max-h-96 space-y-4 border-t bg-muted/30 px-4 py-5 sm:px-6">
              {messages.map((m) => <MessageBubble key={m.id} item={m} />)}
            </ThreadScroll>
          )}
          <InboxComposer applicationId={app.id} placeholder="Write to the employer…" />
        </Card>

        {app.interviews.length > 0 && <Card className="lg:order-3 lg:col-span-3">
            <CardHeader><CardTitle>Interviews</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {app.interviews.map((iv) => (
                <div key={iv.id} className="rounded-2xl border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{ROUND_LABEL[iv.round]}</span><StatusBadge status={iv.status} /></div>
                  <div className="text-sm text-muted-foreground">{formatInTz(iv.scheduledAt, iv.timezone)} · {iv.durationMinutes} min · {humanize(iv.mode)}</div>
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
        </Card>}

        {offer && (
            <Card className="lg:order-3 lg:col-span-3"><CardHeader><CardTitle>Offer</CardTitle></CardHeader><CardContent className="flex flex-wrap items-center justify-between gap-3">
              <div><div className="font-medium">{offer.title} · {formatMoney(offer.salary, offer.currency)}</div><div className="text-sm text-muted-foreground">Joining {formatDate(offer.joiningDate)}</div></div>
              <div className="flex items-center gap-2"><StatusBadge status={offer.status} /><Button asChild size="sm"><Link href="/student/offers">Open</Link></Button></div>
            </CardContent></Card>
        )}
      </div>
    </>
  );
}

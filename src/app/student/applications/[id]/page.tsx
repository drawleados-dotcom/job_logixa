import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronRight, MessageSquare, Video, X } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { getStudentApplication } from "@/lib/services/applications";
import { RESCHEDULE_REQUEST_CUTOFF_HOURS } from "@/lib/services/hiring";
import { NotFoundError } from "@/lib/errors";
import { privateUrl } from "@/lib/storage";
import { ROUND_LABEL } from "@/lib/constants";
import { confirmInterviewAction } from "@/server/actions/student";
import { ActionButton } from "@/components/app/action-button";
import { PageHeader, StatusBadge, StudentStageBadge } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatInTz, formatMoney, humanize, timeAgo } from "@/lib/utils";
import { skillsMatch } from "@/lib/ats/resume-skills";
import { RequestReschedule } from "../../interviews/request-reschedule";
import { WithdrawButton } from "./withdraw";
import { timeline } from "./timeline";

const TITLE = "text-xl font-semibold text-primary";
const CARD = "panel p-5 sm:p-6";
const WORK_MODE: Record<string, string> = { ONSITE: "On-site", REMOTE: "Remote", HYBRID: "Hybrid" };
const INTERVIEW_MODE: Record<string, string> = { ONLINE: "Virtual", ONSITE: "In person", PHONE: "Phone", CAMPUS: "On campus" };

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  let data;
  try { data = await getStudentApplication(await requirePortal("STUDENT"), (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, studentStage } = data;
  const { job } = app;
  const now = new Date();
  const internship = job.employmentType === "INTERNSHIP";
  const closed = ["HIRED", "WITHDRAWN", "REJECTED"].includes(app.stage);
  // Preparing helps until the interviews are behind them.
  const prepare = !closed && !["SELECTED", "OFFER_RECEIVED"].includes(studentStage);
  const steps = timeline({ history: app.history, stage: studentStage, appliedAt: app.appliedAt, interviews: app.interviews, hiringStages: job.hiringStages });
  const next = app.interviews.filter((i) => i.status === "SCHEDULED" && i.scheduledAt >= now).sort((a, b) => +a.scheduledAt - +b.scheduledAt)[0];
  const offer = app.offer && app.offer.status !== "DRAFT" ? app.offer : null;
  const offerOpen = offer?.status === "SENT" && (!offer.expiresAt || offer.expiresAt > now);
  const resumeUrl = app.resume ? await privateUrl(app.resume.fileKey) : null;
  const highlighted = app.resume ? skillsMatch(job.skills, app.resume.skills)?.matched ?? [] : [];
  // A closed job's page is no longer open to students.
  const posting = job.status === "PUBLISHED" && job.moderationStatus !== "REMOVED" && (!job.deadline || job.deadline >= now) ? `/student/${internship && !job.driveId ? "internships" : "jobs"}/${job.id}` : null;
  const inbox = `/student/inbox/${app.id}`;
  const more = internship ? { href: "/student/internships", label: "Explore internships" } : { href: "/student/jobs", label: "Explore jobs" };

  /** What the student can do now, or what they are waiting for. */
  const waiting: { title: string; note: string; href: string; label: string } =
    offerOpen ? { title: "Respond to your offer", note: offer!.expiresAt ? `Open until ${formatDate(offer!.expiresAt)}` : "Review the terms, then accept or decline.", href: "/student/offers", label: "View offer" }
    : studentStage === "ASSESSMENT" ? { title: "Assessment", note: "The employer shares the test link or date in your messages.", href: inbox, label: "Open messages" }
    : studentStage === "SHORTLISTED" ? { title: "You're shortlisted", note: "The employer will confirm the next step.", href: inbox, label: "Open messages" }
    : studentStage === "INTERVIEW_COMPLETED" ? { title: "Waiting for the result", note: "The employer will update you after the interview.", href: inbox, label: "Open messages" }
    : studentStage === "SELECTED" ? { title: "You're selected", note: "The employer is preparing your offer.", href: inbox, label: "Open messages" }
    : studentStage === "OFFER_RECEIVED" ? { title: offer?.status === "ACCEPTED" ? "Offer accepted" : "Your offer", note: offer?.status === "ACCEPTED" ? `Joining ${formatDate(offer.joiningDate)}` : "See where your offer stands.", href: "/student/offers", label: "View offer" }
    : studentStage === "HIRED" ? { title: "You're hired", note: `Congratulations on joining ${job.org.name}.`, href: "/student/offers", label: "View offer" }
    : closed ? { title: "This application is closed", note: "New opportunities are added often.", ...more }
    : { title: "Waiting for the employer", note: "Nothing to do for now. We'll notify you when your application moves.", ...more };

  const status = studentStage === "INTERVIEW_SCHEDULED" ? "Your interview is scheduled. Check the time, link and instructions."
    : studentStage === "SHORTLISTED" ? "Your profile has been shortlisted. The next steps will appear here."
    : studentStage === "ASSESSMENT" ? "You've reached the assessment. Instructions from the employer will appear here."
    : "Messages from the employer will appear here.";

  return (
    <div className="pb-10">
      <PageHeader title="Application Details" bold compact description={<><Link href="/student/applications" className="hover:underline">My Applications</Link> / <span aria-current="page">{job.title}</span></>} />

      <section className="panel mb-5 flex flex-col gap-4 p-5 sm:p-7 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-semibold leading-tight text-primary sm:text-3xl">{job.title}</h2>
          <p className="mt-2 text-muted-foreground">{job.org.name} | {internship ? "Internship" : `${humanize(job.employmentType).replace(" Time", "-time")} job`} | {[...new Set([job.location, WORK_MODE[job.workMode]])].join(", ")}</p>
          <p className="mt-3 text-sm text-muted-foreground">Applied: {formatDate(app.appliedAt)} • Application ID: {app.id.slice(-8).toUpperCase()}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3 md:flex-col md:items-end">
          <StudentStageBadge stage={studentStage} className="px-4 py-2 text-base" />
          {!closed && <WithdrawButton id={app.id} />}
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section className={CARD}>
          <h2 className={TITLE}>Application timeline</h2>
          <ol className="mt-4 space-y-3.5">
            {steps.map((s, i) => (
              <li key={i} aria-current={s.state === "current" ? "step" : undefined} className={cn("flex items-start gap-3", s.state === "done" && "text-brand-teal", s.state === "current" && "font-semibold text-primary", s.state === "closed" && "font-semibold text-destructive", s.state === "pending" && "text-foreground/60")}>
                <span aria-hidden="true" className="flex h-6 w-5 shrink-0 items-center justify-center">
                  {s.state === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : s.state === "closed" ? <X className="h-4 w-4" strokeWidth={3} /> : <span className={cn("h-3 w-3 rounded-full border-2 border-current", s.state === "current" && "bg-current")} />}
                </span>
                <span className="w-24 shrink-0 tabular-nums">{s.state === "pending" ? "Pending" : s.at ? formatDate(s.at) : ""}</span>
                <span className="min-w-0">{s.label}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={CARD}>
          <h2 className={TITLE}>Next action</h2>
          {next ? (
            <>
              <p className="mt-4 font-medium">{ROUND_LABEL[next.round]}</p>
              <p className="mt-1">{formatInTz(next.scheduledAt, next.timezone)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{next.durationMinutes} min | {INTERVIEW_MODE[next.mode] ?? humanize(next.mode)}{next.venue && ` | ${next.venue}`}</p>
              {next.rescheduleRequestedAt ? <p className="mt-2 text-sm font-medium text-warning">Reschedule requested. Waiting for the employer.</p>
                : next.candidateConfirmed ? <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-brand-teal"><Check aria-hidden="true" className="h-4 w-4" />Attendance confirmed</p>
                : <p className="mt-2 text-sm font-medium text-warning">Please confirm your attendance</p>}
              <div className="mt-4 grid gap-2">
                {!next.candidateConfirmed && !next.rescheduleRequestedAt && <ActionButton className="w-full rounded-xl" action={confirmInterviewAction.bind(null, next.id)}>Confirm RSVP</ActionButton>}
                {next.meetingLink && <Button asChild variant={next.candidateConfirmed ? "default" : "outline"} className="w-full rounded-xl"><a href={next.meetingLink} target="_blank" rel="noreferrer"><Video /> Join meeting</a></Button>}
                {+next.scheduledAt - +now >= RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000 && <RequestReschedule interviewId={next.id} current={formatInTz(next.scheduledAt, next.timezone)} pending={!!next.rescheduleRequestedAt} />}
              </div>
            </>
          ) : (
            <>
              <p className="mt-4 font-medium">{waiting.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{waiting.note}</p>
              <Button asChild className="mt-4 w-full rounded-xl"><Link href={waiting.href}>{waiting.label} <ChevronRight /></Link></Button>
            </>
          )}
        </section>

        <section className={cn(CARD, !prepare && "xl:col-span-2")}>
          <h2 className={TITLE}>Submitted application</h2>
          <dl className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-x-1.5"><dt>Resume:</dt><dd className="min-w-0 break-words font-medium">{app.resume?.name ?? "No longer available"}</dd></div>
            <div><dt className="inline">Cover letter: </dt><dd className={app.coverLetter ? "mt-1 whitespace-pre-line text-sm" : "inline"}>{app.coverLetter || "Not submitted"}</dd></div>
            {highlighted.length > 0 && <div className="flex flex-wrap gap-x-1.5"><dt>Skills highlighted:</dt><dd>{highlighted.join(", ")}</dd></div>}
            {app.answers.map((a) => <div key={a.id}><dt className="text-sm text-muted-foreground">{a.question.question}</dt><dd className="mt-0.5 whitespace-pre-line">{a.answer}</dd></div>)}
          </dl>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-brand-teal">
            {resumeUrl && <a href={resumeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">View submitted resume <ChevronRight aria-hidden="true" className="h-4 w-4" /></a>}
            {posting && <Link href={posting} className="inline-flex items-center gap-1 hover:underline">View {internship ? "internship" : "job"} <ChevronRight aria-hidden="true" className="h-4 w-4" /></Link>}
          </div>
        </section>

        {prepare && (
          <section className={CARD}>
            <h2 className={TITLE}>Interview preparation</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
              {job.skills.length > 0 && <li>Revise {job.skills.join(", ")}</li>}
              <li>Be ready to explain everything on the resume you sent</li>
              <li>Read the role again and note your questions</li>
              {next?.instructions && <li className="whitespace-pre-line"><b>From the employer:</b> {next.instructions}</li>}
            </ul>
            {posting && <Button asChild className="mt-5 w-full rounded-xl"><Link href={posting}>Review the role <ChevronRight /></Link></Button>}
          </section>
        )}

        {app.interviews.length > 0 && (
          <section className={cn(CARD, "xl:col-span-2")}>
            <h2 className={TITLE}>Interviews</h2>
            <ul className="mt-3 divide-y">
              {app.interviews.map((iv) => (
                <li key={iv.id} className="py-3 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{ROUND_LABEL[iv.round]}</span><StatusBadge status={iv.status} /></div>
                  <p className="text-sm text-muted-foreground">{formatInTz(iv.scheduledAt, iv.timezone)} | {iv.durationMinutes} min | {INTERVIEW_MODE[iv.mode] ?? humanize(iv.mode)}</p>
                  {iv.feedback.map((f) => (
                    <div key={f.id} className="mt-2 rounded-xl bg-muted px-4 py-3 text-sm">
                      <p className="font-medium">Feedback shared · {f.score}/10</p>
                      {f.strengths && <p><b>Strengths:</b> {f.strengths}</p>}
                      {f.weaknesses && <p><b>To improve:</b> {f.weaknesses}</p>}
                      {f.comments && <p>{f.comments}</p>}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        {offer && (
          <section className={cn(CARD, "flex flex-wrap items-center justify-between gap-4 xl:col-span-2")}>
            <div><h2 className={TITLE}>Offer</h2><p className="mt-2 font-medium">{offer.title} · {formatMoney(offer.salary, offer.currency)}</p><p className="text-sm text-muted-foreground">Joining {formatDate(offer.joiningDate)}</p></div>
            <div className="flex items-center gap-3"><StatusBadge status={offer.status} /><Button asChild variant="outline" className="rounded-xl"><Link href="/student/offers">Open</Link></Button></div>
          </section>
        )}

        <section className={cn(CARD, "xl:col-span-2")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={TITLE}>Employer updates &amp; messages</h2>
            <Button asChild variant="outline" className="rounded-xl"><Link href={inbox}><MessageSquare /> Message employer</Link></Button>
          </div>
          {app.messages.length === 0 ? <p className="mt-3 text-muted-foreground">{status}</p> : (
            <ul className="mt-3 divide-y">
              {app.messages.map((m) => (
                <li key={m.id} className="py-3 last:pb-0">
                  <p className="line-clamp-3 whitespace-pre-line text-[15px]">{m.body || "Sent an attachment"}</p>
                  {m.linkUrl && <a href={m.linkUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-teal hover:underline">{m.linkLabel || "Open link"} <ChevronRight aria-hidden="true" className="h-4 w-4" /></a>}
                  <p className="mt-1 text-xs text-muted-foreground">{job.org.name} · {timeAgo(m.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { RECRUITER_ROLES } from "@/lib/auth/guards";
import { getCandidate } from "@/lib/services/applications";
import { NotFoundError } from "@/lib/errors";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { stageName } from "@/lib/pipeline";
import { formatDate, formatDateTime, formatInTz, timeAgo } from "@/lib/utils";
import { ROUND_LABEL } from "@/lib/constants";
import { fillPlaceholders } from "@/lib/stage-messages";
import { stageDue } from "@/lib/recruitment-health";
import { businessDaysBetween } from "@/lib/recruitment-sla";
import { getRecruitmentSla } from "@/lib/services/recruitment-pace";
import { EducationCard } from "@/components/app/education-card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScheduleInterview } from "./interviews";
import { OfferPanel } from "./offer";
import { StageControl, AssignControl, RatingControl, TagsControl } from "./controls";
import { NotesPanel } from "./notes";
import { PublicProfileView } from "@/components/app/public-profile-view";
import { getApplicantPublicProfile } from "@/lib/services/student";
import { Download, Handshake, MessageSquare } from "lucide-react";
import type { ApplicationStage } from "@prisma/client";
import { humanize } from "@/lib/utils";

export const metadata = { title: "Candidate" };

/** The round the schedule form starts on for a stage. */
const ROUND_FOR: Partial<Record<ApplicationStage, "ASSESSMENT" | "ROUND_1" | "ROUND_2" | "HR">> = { ASSESSMENT: "ASSESSMENT", INTERVIEW_2: "ROUND_2", HR_INTERVIEW: "HR" };
const TABS = ["profile", "resume", "application", "history", "timeline", "comms"];

export default async function CandidatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const actor = await requirePortal("COMPANY");
  let data;
  try { data = await getCandidate(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, timeline, communications, otherApps, documents, templates, eligibility } = data;
  const s = app.student;
  const [members, resumeView, resumeDl, letterUrl, sla, stages, stageTemplates, publicProfile] = await Promise.all([
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    app.resume ? privateUrl(app.resume.fileKey) : null,
    app.resume ? privateUrl(app.resume.fileKey, `${s.user.name.replace(/\W+/g, "_")}-resume${app.resume.mimeType === "application/pdf" ? ".pdf" : ".docx"}`) : null,
    app.offer?.letterKey ? privateUrl(app.offer.letterKey) : null,
    getRecruitmentSla(actor!.org!.id),
    getStageSettings(actor!.org!.id),
    getStageTemplates(actor!.org!.id),
    getApplicantPublicProfile(s.id), // the employer may see this student: getCandidate checked it
  ]);
  const STAGE_LABEL = stages.labels;
  const docLinks = await Promise.all(documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) })));
  const team = members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role }));
  const canRecruit = RECRUITER_ROLES.includes(actor!.memberRole!);

  const now = new Date();
  const due = stageDue(app.stage, app.stageChangedAt, app.interviews, sla);
  const waiting = businessDaysBetween(app.stageChangedAt, now);
  const next = [...app.interviews].reverse().find((i) => i.status === "SCHEDULED" && i.scheduledAt > now);
  const canSchedule = canRecruit && !["HIRED", "WITHDRAWN", "REJECTED", "OFFER_RELEASED"].includes(app.stage);
  const applications = [{ id: app.id, job: app.job, stage: app.stage, customStage: app.customStage, appliedAt: app.appliedAt }, ...otherApps].sort((a, b) => +b.appliedAt - +a.appliedAt);

  return (
    <>
      <PageHeader title={s.user.name} back={{ href: `/company/candidates?jobId=${app.jobId}`, label: "Candidates" }}
        description={<span className="flex flex-wrap items-center gap-2">Applied for <Link href={`/company/jobs/${app.jobId}`} className="text-primary hover:underline">{app.job.title}</Link> · {timeAgo(app.appliedAt)} <StatusBadge status={app.stage} label={stageName(stages, app)} />{app.drive && <Badge variant="secondary">{app.drive.title}</Badge>}</span>}
        actions={canRecruit ? <><Button asChild variant="outline"><Link href={`/company/inbox/${app.id}`}><MessageSquare /> Message</Link></Button><StageControl app={{ stage: app.stage, customStage: app.customStage }} candidate={{ id: app.id, name: s.user.name, jobTitle: app.job.title }} stages={stages} templates={stageTemplates} companyName={actor!.org!.name} /></> : undefined} />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Tabs defaultValue={tab && TABS.includes(tab) ? tab : "profile"}>
            <TabsList variant="boxes">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="resume">Resume</TabsTrigger>
              <TabsTrigger value="application">Application</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="comms">Communications</TabsTrigger>
            </TabsList>
            {/* The student's public profile. Email and phone are in the candidate popup. */}
            <TabsContent value="profile" className="space-y-6">
              {publicProfile && <PublicProfileView p={publicProfile} heading="h2" portfolioHref={s.portfolioPublished && s.portfolioSlug ? `/portfolio/${s.portfolioSlug}` : null} />}
              <EducationCard items={s.educations} />
            </TabsContent>

            <TabsContent value="resume"><Card><CardContent className="space-y-3 pt-5">
              {!app.resume ? <p className="text-sm text-muted-foreground">The resume attached to this application was deleted.</p> : <>
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{app.resume.name}</span><Button asChild size="sm" variant="outline"><a href={resumeDl!}><Download /> Download</a></Button></div>
                {app.resume.mimeType === "application/pdf" ? <iframe src={resumeView!} title="Resume preview" className="h-[75vh] w-full rounded-2xl border" /> : <p className="text-sm text-muted-foreground">DOCX files can&apos;t be previewed in the browser — download to view.</p>}
              </>}
            </CardContent></Card></TabsContent>

            <TabsContent value="application"><Card><CardContent className="space-y-4 pt-5 text-sm">
              <div className={eligibility.eligible ? "rounded-xl border border-success/30 bg-success/10 p-3" : "rounded-xl border border-warning/40 bg-warning/10 p-3"}>
                <b>Eligibility check:</b> {eligibility.eligible ? "meets all eligibility criteria for this job." : eligibility.reasons.join("; ")}
              </div>
              <DL items={[["Source", app.source.replace("_", " ").toLowerCase()], ["Applied", formatDateTime(app.appliedAt)], ["In stage since", formatDateTime(app.stageChangedAt)], ["Other applications here", otherApps.map((o) => `${o.job.title} (${STAGE_LABEL[o.stage]})`).join(", ") || "None"]]} />
              <div><div className="text-xs text-muted-foreground">Documents attached</div>{docLinks.length === 0 ? <p>Resume only</p> : <ul className="list-disc pl-5">{docLinks.map((d) => <li key={d.id}><a className="text-primary hover:underline" href={d.url} target="_blank" rel="noreferrer">{d.name}</a> <span className="text-xs text-muted-foreground">({humanize(d.kind).toLowerCase()})</span></li>)}</ul>}</div>
              <div><div className="text-xs text-muted-foreground">Cover letter</div><p className="whitespace-pre-line">{app.coverLetter || "—"}</p></div>
              {app.answers.map((a) => <div key={a.id}><div className="text-xs text-muted-foreground">{a.question.question}</div><p className="whitespace-pre-line">{a.answer}</p></div>)}
            </CardContent></Card></TabsContent>

            <TabsContent value="history" className="space-y-6">
              <Card><CardHeader><CardTitle>Application history</CardTitle></CardHeader><CardContent>
                <ul className="divide-y">{applications.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                    <div className="min-w-0">{o.id === app.id ? <span className="font-medium">{o.job.title} (this application)</span> : <Link href={`/company/candidates/${o.id}`} className="font-medium hover:text-primary">{o.job.title}</Link>}<div className="text-xs text-muted-foreground">Applied {formatDateTime(o.appliedAt)}</div></div>
                    <StatusBadge status={o.stage} label={stageName(stages, o)} />
                  </li>
                ))}</ul>
              </CardContent></Card>
              <Card><CardHeader><CardTitle>Interview history</CardTitle></CardHeader><CardContent>
                {app.interviews.length === 0 ? <p className="text-sm text-muted-foreground">No assessments or interviews yet.</p> : <ul className="space-y-3">{app.interviews.map((i) => (
                  <li key={i.id} className="rounded-2xl border p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{ROUND_LABEL[i.round]}</span><StatusBadge status={i.status} />{i.outcome && <Badge variant={i.outcome === "PASS" ? "success" : i.outcome === "HOLD" ? "warning" : "destructive"}>{humanize(i.outcome)}</Badge>}</div>
                    <p className="mt-1 text-muted-foreground">{formatInTz(i.scheduledAt, i.timezone)} · {i.durationMinutes} min · {humanize(i.mode)}</p>
                    <p className="text-xs text-muted-foreground">Interviewers: {i.panel.map((p) => p.user.name).join(", ") || "None"}</p>
                    {i.feedback.map((f) => <div key={f.id} className="mt-3 rounded-xl bg-muted/60 p-3"><div className="font-medium">{f.author.name}: {f.score}/10 · {humanize(f.recommendation)}</div>{f.strengths && <p><b className="font-medium">Strengths:</b> {f.strengths}</p>}{f.weaknesses && <p><b className="font-medium">Concerns:</b> {f.weaknesses}</p>}{f.comments && <p className="whitespace-pre-line">{f.comments}</p>}</div>)}
                    {i.feedback.length === 0 && i.scheduledAt < now && !["CANCELLED", "NO_SHOW"].includes(i.status) && <p className="mt-2 text-xs"><Link href="/company/interviews?when=feedback" className="text-warning hover:underline">Feedback pending</Link></p>}
                  </li>
                ))}</ul>}
              </CardContent></Card>
            </TabsContent>

            <TabsContent value="timeline"><Card><CardContent className="pt-5">
              <ol className="relative space-y-4 border-l pl-6">
                {[...app.history.map((h) => ({ id: h.id, at: h.createdAt, text: `${h.fromStage ? `${h.fromCustomLabel ?? STAGE_LABEL[h.fromStage]} → ` : ""}${h.toCustomLabel ?? STAGE_LABEL[h.toStage]}`, by: h.changedBy?.name, note: h.note })),
                  ...timeline.filter((t) => t.action !== "application.stage_changed").map((t) => ({ id: t.id, at: t.createdAt, text: t.summary, by: t.actor?.name, note: null }))]
                  .sort((a, b) => +new Date(b.at) - +new Date(a.at))
                  .map((e) => <li key={e.id}><span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary/60" /><div className="text-sm font-medium">{e.text}</div><div className="text-xs text-muted-foreground">{e.by ?? "System"} · {formatDateTime(e.at)}</div>{e.note && <div className="text-sm text-muted-foreground">“{e.note}”</div>}</li>)}
              </ol>
            </CardContent></Card></TabsContent>

            <TabsContent value="comms"><Card><CardContent className="space-y-2 pt-5">
              <p className="text-xs text-muted-foreground">Messages Talentsphere sent to the candidate about this application (in-app + email).</p>
              {communications.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : communications.map((c) => <div key={c.id} className="rounded-xl border p-2 text-sm"><div className="font-medium">{c.title}</div>{c.body && <div className="text-muted-foreground">{c.body}</div>}<div className="text-xs text-muted-foreground">{formatDateTime(c.createdAt)} · {c.readAt ? "read" : "unread"}</div></div>)}
            </CardContent></Card></TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Recruitment status</CardTitle></CardHeader><CardContent className="space-y-4">
            <DL className="sm:grid-cols-1" items={[
              ["Current stage", <StatusBadge key="stage" status={app.stage} label={stageName(stages, app)} />],
              ["In this stage", <>{waiting} business {waiting === 1 ? "day" : "days"}{due && <span className={due < now ? "text-destructive" : "text-muted-foreground"}> · {due < now ? "past the SLA" : `due ${formatDate(due)}`}</span>}</>],
              ...(next ? [["Next interview", `${ROUND_LABEL[next.round]}, ${formatInTz(next.scheduledAt, next.timezone)}`] as [string, string]] : []),
              ...(app.offer ? [["Offer", <StatusBadge key="offer" status={app.offer.status} />] as [string, React.ReactNode]] : []),
            ]} />
            <div className="flex flex-wrap gap-2">
              {canSchedule && <ScheduleInterview applicationId={app.id} team={team} round={ROUND_FOR[app.stage]} />}
              {(app.offer || (canRecruit && app.stage === "SELECTED")) && (
                <Dialog>
                  <DialogTrigger asChild><Button size="sm" variant="outline"><Handshake /> {app.offer ? "Manage offer" : "Prepare offer"}</Button></DialogTrigger>
                  <DialogContent wide className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Offer for {s.user.name}</DialogTitle></DialogHeader>
                    <OfferPanel appId={app.id} stage={app.stage} offer={app.offer ? JSON.parse(JSON.stringify(app.offer)) : null} letterUrl={letterUrl} jobTitle={app.job.title} canRecruit={canRecruit} isInternship={app.job.employmentType === "INTERNSHIP"} templates={templates}
                      candidateName={s.user.name} welcome={fillPlaceholders(stageTemplates.HIRED.body, { candidateName: s.user.name, jobTitle: app.job.title, companyName: actor!.org!.name })} />
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Personal information</CardTitle></CardHeader><CardContent>
            <DL className="sm:grid-cols-1" items={[
              ["Email", <a key="email" href={`mailto:${s.user.email}`} className="text-primary hover:underline">{s.user.email}</a>],
              ["Phone", s.phone ? <a key="phone" href={`tel:${s.phone}`} className="text-primary hover:underline">{s.phone}</a> : null],
              ["Location", [s.city, s.state].filter(Boolean).join(", ") || null],
              ["College", s.college?.name ?? s.collegeName],
              ["Degree", [s.degree, s.branch].filter(Boolean).join(" · ") || null],
              ["Graduation year", s.graduationYear],
              ["CGPA", s.cgpa?.toFixed(2)],
            ]} />
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Recruiter tools</CardTitle></CardHeader><CardContent className="space-y-4">
            <AssignControl id={app.id} value={app.assignedToId} team={team} disabled={!canRecruit} />
            <RatingControl id={app.id} value={app.rating} />
            <TagsControl id={app.id} value={app.tags} disabled={!canRecruit} />
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Notes</CardTitle></CardHeader><CardContent>
            <NotesPanel appId={app.id} notes={app.notes.map((n) => ({ id: n.id, body: n.body, author: n.author.name, createdAt: n.createdAt.toISOString(), mine: n.authorId === actor!.id }))} />
          </CardContent></Card>
        </div>
      </div>
    </>
  );
}

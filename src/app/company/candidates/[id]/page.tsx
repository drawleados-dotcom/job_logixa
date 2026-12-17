import { codingLink } from "@/lib/profile-links";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { getCandidate } from "@/lib/services/applications";
import { NotFoundError } from "@/lib/errors";
import { privateUrl, assetUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { ROUND_LABEL } from "@/lib/constants";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { fillPlaceholders } from "@/lib/stage-messages";
import { stageName } from "@/lib/pipeline";
import { formatDate, formatDateTime, timeAgo } from "@/lib/utils";
import { StageControl, AssignControl, RatingControl, TagsControl } from "./controls";
import { NotesPanel } from "./notes";
import { ScheduleInterview, InterviewActions, RescheduleRequest } from "./interviews";
import { OfferPanel } from "./offer";
import { FullProfile } from "./full-profile";
import { PublicProfileView } from "@/components/app/public-profile-view";
import { getApplicantPublicProfile } from "@/lib/services/student";
import { Download, ExternalLink, MessageSquare } from "lucide-react";
import { humanize } from "@/lib/utils";
import { formatInTz } from "@/lib/services/hiring";

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  let data;
  try { data = await getCandidate(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, timeline, communications, otherApps, documents, templates, eligibility } = data;
  const s = app.student;
  const [members, resumeView, resumeDl, avatar, letterUrl, stages, stageTemplates, publicProfile] = await Promise.all([
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    app.resume ? privateUrl(app.resume.fileKey) : null,
    app.resume ? privateUrl(app.resume.fileKey, `${s.user.name.replace(/\W+/g, "_")}-resume${app.resume.mimeType === "application/pdf" ? ".pdf" : ".docx"}`) : null,
    assetUrl(s.user.avatarKey),
    app.offer?.letterKey ? privateUrl(app.offer.letterKey) : null,
    getStageSettings(actor!.org!.id),
    getStageTemplates(actor!.org!.id),
    getApplicantPublicProfile(s.id), // the employer may see this student: getCandidate checked it
  ]);
  const STAGE_LABEL = stages.labels;
  const docLinks = await Promise.all(documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) })));
  const team = members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role }));
  const canRecruit = ["OWNER", "ADMIN", "RECRUITER"].includes(actor!.memberRole!);
  const iv = JSON.parse(JSON.stringify(app.interviews));

  return (
    <>
      <PageHeader title={s.user.name} back={{ href: `/company/candidates?jobId=${app.jobId}`, label: "Candidates" }}
        description={<span className="flex flex-wrap items-center gap-2">Applied for <Link href={`/company/jobs/${app.jobId}`} className="text-primary hover:underline">{app.job.title}</Link> · {timeAgo(app.appliedAt)} <StatusBadge status={app.stage} label={stageName(stages, app)} />{app.drive && <Badge variant="secondary">{app.drive.title}</Badge>}</span>}
        actions={canRecruit ? <><Button asChild variant="outline"><Link href={`/company/inbox/${app.id}`}><MessageSquare /> Message</Link></Button><StageControl app={{ stage: app.stage, customStage: app.customStage }} candidate={{ id: app.id, name: s.user.name, jobTitle: app.job.title }} stages={stages} templates={stageTemplates} companyName={actor!.org!.name} /></> : undefined} />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Tabs defaultValue="profile">
            <TabsList variant="boxes">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="resume">Resume</TabsTrigger>
              <TabsTrigger value="application">Application</TabsTrigger>
              <TabsTrigger value="interviews">Interviews ({app.interviews.length})</TabsTrigger>
              <TabsTrigger value="offer">Offer</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="comms">Communications</TabsTrigger>
            </TabsList>
            {/* The public profile first; everything else (contact, marks, education…) on request. */}
            <TabsContent value="profile" className="space-y-4">
              {publicProfile && <PublicProfileView p={publicProfile} heading="h2" portfolioHref={s.portfolioPublished && s.portfolioSlug ? `/portfolio/${s.portfolioSlug}` : null} />}
              <FullProfile><Card><CardHeader><CardTitle>Full profile</CardTitle></CardHeader><CardContent className="space-y-6">
              <div className="flex items-center gap-4"><Avatar name={s.user.name} src={avatar} className="h-14 w-14 shrink-0" /><div className="min-w-0"><div className="font-semibold">{s.user.name}</div><div className="text-sm text-muted-foreground">{s.headline}</div><div className="break-words text-sm">{s.user.email}{s.phone && ` · ${s.phone}`}</div></div></div>
              {s.bio && <p className="text-sm">{s.bio}</p>}
              <DL items={[["College", s.college?.name ?? s.collegeName], ["Degree / branch", [s.degree, s.branch].filter(Boolean).join(" · ") || s.department?.name], ["Course", s.course?.name], ["Graduation", s.graduationYear], ["CGPA", s.cgpa?.toString()], ["Backlogs", s.activeBacklogs], ["Academic record", s.academicVerifiedAt ? `Verified by college ${formatDate(s.academicVerifiedAt)}` : "Not yet verified"], ["Experience", `${s.totalExperienceYears} yrs`], ["Location", [s.city, s.state, s.country].filter(Boolean).join(", ")], ["Available", s.availability ? humanize(s.availability) + (s.availableFrom ? ` (${formatDate(s.availableFrom)})` : "") : "—"]]} />
              <div><div className="mb-1 text-xs text-muted-foreground">Skills</div><div className="flex flex-wrap gap-1">{(s.skillDetails.length ? s.skillDetails : s.skills.map((name) => ({ name, level: null as string | null, category: "TECHNICAL" }))).map((k) => <Badge key={k.name} variant={k.category === "TOOL" ? "outline" : "secondary"}>{k.name}{k.level && <span className="ml-1 text-[10px] opacity-70">{k.level.toLowerCase()}</span>}</Badge>)}</div></div>
              <div className="flex flex-wrap gap-3 text-sm">{s.linkedinUrl && <a className="text-primary hover:underline" href={s.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn</a>}{s.githubUrl && <a className="text-primary hover:underline" href={s.githubUrl} target="_blank" rel="noreferrer">GitHub</a>}{(["HackerRank", "LeetCode"] as const).map((x) => { const url = codingLink(s.codingProfiles, x); return url && <a key={x} className="text-primary hover:underline" href={url} target="_blank" rel="noreferrer">{x}</a>; })}{s.portfolioPublished && s.portfolioSlug && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`/portfolio/${s.portfolioSlug}`} target="_blank" rel="noreferrer">Portfolio <ExternalLink className="h-3 w-3" /></a>}</div>
              {s.educations.length > 0 && <div><h4 className="mb-2 text-sm font-semibold">Education</h4>{s.educations.map((e) => <div key={e.id} className="text-sm"><b>{e.degree}</b>{e.fieldOfStudy && `, ${e.fieldOfStudy}`} — {e.institution} {[e.startYear, e.endYear].filter(Boolean).join("–")}{e.grade && ` · ${e.grade}`}</div>)}</div>}
              {s.experiences.length > 0 && <div><h4 className="mb-2 text-sm font-semibold">Experience</h4>{s.experiences.map((e) => <div key={e.id} className="mb-2 text-sm"><b>{e.title}</b> · {e.company} <span className="text-muted-foreground">({formatDate(e.startDate, "MMM yyyy")} – {e.current ? "Present" : formatDate(e.endDate, "MMM yyyy")})</span>{e.description && <p className="text-muted-foreground">{e.description}</p>}</div>)}</div>}
              {s.projects.length > 0 && <div><h4 className="mb-2 text-sm font-semibold">Portfolio projects</h4><div className="grid gap-2 sm:grid-cols-2">{s.projects.map((p) => <div key={p.id} className="rounded-2xl border p-3 text-sm"><div className="font-medium">{p.title}</div><p className="line-clamp-3 text-muted-foreground">{p.description}</p><div className="mt-1 flex gap-2">{p.githubUrl && <a href={p.githubUrl} className="text-xs text-primary" target="_blank" rel="noreferrer">Code</a>}{p.liveUrl && <a href={p.liveUrl} className="text-xs text-primary" target="_blank" rel="noreferrer">Live</a>}</div></div>)}</div></div>}
              {s.certifications.length > 0 && <div><h4 className="mb-2 text-sm font-semibold">Certifications</h4><ul className="list-disc pl-5 text-sm">{s.certifications.map((c) => <li key={c.id}>{c.name}{c.issuer && ` — ${c.issuer}`}</li>)}</ul></div>}
              {s.achievements.length > 0 && <div><h4 className="mb-2 text-sm font-semibold">Achievements</h4><ul className="list-disc pl-5 text-sm">{s.achievements.map((a) => <li key={a.id}>{a.title}</li>)}</ul></div>}
              </CardContent></Card></FullProfile>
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

            <TabsContent value="interviews"><Card><CardContent className="space-y-4 pt-5">
              {canRecruit && !["HIRED", "WITHDRAWN", "REJECTED", "OFFER_RELEASED"].includes(app.stage) && <ScheduleInterview applicationId={app.id} team={team} />}
              {iv.length === 0 ? <p className="text-sm text-muted-foreground">No interviews yet.</p> : iv.map((i: any) => (
                <div key={i.id} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2"><span className="font-medium">{ROUND_LABEL[i.round as keyof typeof ROUND_LABEL]}</span><StatusBadge status={i.status} />{i.candidateConfirmed && <Badge variant="success">Confirmed</Badge>}{i.status === "SCHEDULED" && i.rescheduleRequestedAt && <Badge variant="warning">Reschedule requested</Badge>}</div>
                    <InterviewActions interview={i} appId={app.id} canRecruit={canRecruit} isPanelist={i.panel.some((p: any) => p.userId === actor!.id)} />
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">{formatInTz(new Date(i.scheduledAt), i.timezone)} · {i.durationMinutes} min · {humanize(i.mode).toLowerCase()} {i.meetingLink && <a href={i.meetingLink} className="text-primary" target="_blank" rel="noreferrer">· link</a>}{i.venue && ` · ${i.venue}`}</div>
                  <div className="text-xs text-muted-foreground">{i.panel.length > 1 ? "Panel" : "Interviewer"}: {i.panel.map((p: any) => p.user.name).join(", ") || "—"}{i.outcome && <> · Decision: <b>{i.outcome.toLowerCase()}</b></>}{i.rescheduleCount > 0 && ` · rescheduled ${i.rescheduleCount}×`}</div>
                  <RescheduleRequest interview={i} appId={app.id} canRecruit={canRecruit} format={(i.rescheduleRequestTimes ?? []).map((t: string) => formatInTz(new Date(t), i.timezone))} />
                  {i.events.length > 1 && <details className="mt-1 text-xs"><summary className="cursor-pointer text-muted-foreground">History ({i.events.length})</summary><ul className="mt-1 space-y-0.5">{i.events.map((e: any) => <li key={e.id}>{formatDateTime(e.createdAt)} — {humanize(e.action).toLowerCase()}{e.fromTime && e.toTime && `: ${formatDateTime(e.fromTime)} → ${formatDateTime(e.toTime)}`}{e.reason && ` (${e.reason})`}</li>)}</ul></details>}
                  {i.feedback.map((f: any) => <div key={f.id} className="mt-2 rounded-md bg-muted/50 p-2 text-sm"><div className="font-medium">{f.author.name}: {f.score}/10 · {f.recommendation.replace("_", " ").toLowerCase()} {f.sharedWithCandidate && <Badge variant="outline">shared</Badge>}</div>{f.strengths && <div><b>Strengths:</b> {f.strengths}</div>}{f.weaknesses && <div><b>Concerns:</b> {f.weaknesses}</div>}{f.comments && <div>{f.comments}</div>}</div>)}
                </div>
              ))}
            </CardContent></Card></TabsContent>

            <TabsContent value="offer"><Card><CardContent className="pt-5">
              <OfferPanel appId={app.id} stage={app.stage} offer={app.offer ? JSON.parse(JSON.stringify(app.offer)) : null} letterUrl={letterUrl} jobTitle={app.job.title} canRecruit={canRecruit} isInternship={app.job.employmentType === "INTERNSHIP"} templates={templates}
                candidateName={s.user.name} welcome={fillPlaceholders(stageTemplates.HIRED.body, { candidateName: s.user.name, jobTitle: app.job.title, companyName: actor!.org!.name })} />
            </CardContent></Card></TabsContent>

            <TabsContent value="timeline"><Card><CardContent className="pt-5">
              <ol className="relative space-y-4 border-l pl-6">
                {[...app.history.map((h) => ({ id: h.id, at: h.createdAt, text: `${h.fromStage ? `${h.fromCustomLabel ?? STAGE_LABEL[h.fromStage]} → ` : ""}${h.toCustomLabel ?? STAGE_LABEL[h.toStage]}`, by: h.changedBy?.name, note: h.note })),
                  ...timeline.filter((t) => t.action !== "application.stage_changed").map((t) => ({ id: t.id, at: t.createdAt, text: t.summary, by: t.actor?.name, note: null }))]
                  .sort((a, b) => +new Date(b.at) - +new Date(a.at))
                  .map((e) => <li key={e.id}><span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary/60" /><div className="text-sm font-medium">{e.text}</div><div className="text-xs text-muted-foreground">{e.by ?? "System"} · {formatDateTime(e.at)}</div>{e.note && <div className="text-sm text-muted-foreground">“{e.note}”</div>}</li>)}
              </ol>
            </CardContent></Card></TabsContent>

            <TabsContent value="comms"><Card><CardContent className="space-y-2 pt-5">
              <p className="text-xs text-muted-foreground">Messages Logixa sent to the candidate about this application (in-app + email).</p>
              {communications.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : communications.map((c) => <div key={c.id} className="rounded-xl border p-2 text-sm"><div className="font-medium">{c.title}</div>{c.body && <div className="text-muted-foreground">{c.body}</div>}<div className="text-xs text-muted-foreground">{formatDateTime(c.createdAt)} · {c.readAt ? "read" : "unread"}</div></div>)}
            </CardContent></Card></TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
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

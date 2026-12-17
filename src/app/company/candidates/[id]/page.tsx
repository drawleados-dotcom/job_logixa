import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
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
import { formatDateTime, timeAgo } from "@/lib/utils";
import { StageControl, AssignControl, RatingControl, TagsControl } from "./controls";
import { NotesPanel } from "./notes";
import { PublicProfileView } from "@/components/app/public-profile-view";
import { getApplicantPublicProfile } from "@/lib/services/student";
import { Download, MessageSquare } from "lucide-react";
import { humanize } from "@/lib/utils";

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  let data;
  try { data = await getCandidate(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { app, timeline, communications, otherApps, documents, eligibility } = data;
  const s = app.student;
  const [members, resumeView, resumeDl, stages, stageTemplates, publicProfile] = await Promise.all([
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    app.resume ? privateUrl(app.resume.fileKey) : null,
    app.resume ? privateUrl(app.resume.fileKey, `${s.user.name.replace(/\W+/g, "_")}-resume${app.resume.mimeType === "application/pdf" ? ".pdf" : ".docx"}`) : null,
    getStageSettings(actor!.org!.id),
    getStageTemplates(actor!.org!.id),
    getApplicantPublicProfile(s.id), // the employer may see this student: getCandidate checked it
  ]);
  const STAGE_LABEL = stages.labels;
  const docLinks = await Promise.all(documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) })));
  const team = members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role }));
  const canRecruit = ["OWNER", "ADMIN", "RECRUITER"].includes(actor!.memberRole!);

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
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="comms">Communications</TabsTrigger>
            </TabsList>
            {/* The student's public profile. Email and phone are in the candidate popup. */}
            <TabsContent value="profile">
              {publicProfile && <PublicProfileView p={publicProfile} heading="h2" portfolioHref={s.portfolioPublished && s.portfolioSlug ? `/portfolio/${s.portfolioSlug}` : null} />}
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Mail } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { getTalentProfile } from "@/lib/services/talent";
import { getStageSettings } from "@/lib/services/pipeline";
import { stageName } from "@/lib/pipeline";
import { AVAILABILITY_LABEL } from "@/lib/talent-match";
import { DL, PageHeader, StatusBadge } from "@/components/app/page";
import { EducationCard } from "@/components/app/education-card";
import { PublicProfileView } from "@/components/app/public-profile-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { SaveCandidate } from "../save-button";

export const metadata = { title: "Student Profile" };

/** A candidate's profile from Talent Discovery. An applicant's full record is on the candidate page it links to. */
export default async function TalentProfile({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COMPANY");
  let d;
  try { d = await getTalentProfile(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError || e instanceof ForbiddenError) notFound(); throw e; }
  const { student: s, profile, educations, applications, saved, verified, email, matches } = d;
  const stages = await getStageSettings(actor!.org!.id);
  const available = s.availability && `${AVAILABILITY_LABEL[s.availability] ?? s.availability}${s.availability === "FROM_DATE" && s.availableFrom ? ` (${formatDate(s.availableFrom)})` : ""}`;
  return (
    <>
      <PageHeader title={s.user.name} back={{ href: "/company/talent", label: "Talent Discovery" }} description={s.headline ?? undefined}
        actions={<>{email && <Button asChild size="sm" variant="outline"><a href={`mailto:${email}`}><Mail /> Email</a></Button>}<SaveCandidate studentId={s.id} saved={saved} name={s.user.name} /></>} />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <PublicProfileView p={profile} heading="h2" portfolioHref={null} />
          <EducationCard items={educations} />
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Personal information</CardTitle></CardHeader><CardContent>
            <DL className="sm:grid-cols-1" items={[
              ["Email", email], ["Location", [s.city, s.state].filter(Boolean).join(", ") || null], ["Degree", [s.degree, s.branch].filter(Boolean).join(" · ") || null],
              ["Graduation year", s.graduationYear], ["CGPA", s.cgpa?.toFixed(2)], ["Available", available],
            ]} />
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Match with your open jobs</CardTitle><CardDescription>Required and preferred skills, degree, batch and CGPA.</CardDescription></CardHeader><CardContent>
            {matches.length === 0 ? <p className="text-sm text-muted-foreground">You have no open jobs to match.</p> : (
              <ul className="space-y-4">{matches.slice(0, 5).map((m) => (
                <li key={m.jobId} className="text-sm">
                  <div className="mb-1.5 flex justify-between gap-3"><Link href={`/company/jobs/${m.jobId}`} className="truncate font-medium hover:text-primary">{m.jobTitle}</Link><b className="shrink-0 tabular-nums">{m.percent}%</b></div>
                  <Progress value={m.percent} />
                  {m.missing.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Missing {m.missing.join(", ")}</p>}
                </li>
              ))}</ul>
            )}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Verified skills</CardTitle><CardDescription>Backed by a resume, project or certificate.</CardDescription></CardHeader><CardContent>
            {verified.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
              <ul className="flex flex-wrap gap-1.5">{verified.map((v) => <li key={v} className="inline-flex items-center gap-1 rounded-md bg-success/[0.12] px-2 py-0.5 text-xs font-medium text-success"><BadgeCheck aria-hidden="true" className="h-3 w-3" />{v}</li>)}</ul>
            )}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Application history</CardTitle></CardHeader><CardContent>
            {applications.length === 0 ? <p className="text-sm text-muted-foreground">Hasn&apos;t applied to your company.</p> : (
              <ul className="space-y-3">{applications.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0"><Link href={`/company/candidates/${a.id}`} className="block truncate font-medium hover:text-primary">{a.job.title}</Link><span className="text-xs text-muted-foreground">Applied {formatDate(a.appliedAt)}</span></div>
                  <StatusBadge status={a.stage} label={stageName(stages, a)} />
                </li>
              ))}</ul>
            )}
          </CardContent></Card>
        </div>
      </div>
    </>
  );
}

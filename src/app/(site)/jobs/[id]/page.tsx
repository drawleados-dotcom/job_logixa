import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MapPin, Briefcase, Clock, Users, Building2, Lock } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { getPublicJob } from "@/lib/services/public-jobs";
import { pay } from "@/components/site/job-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, humanize, initials, timeAgo } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const j = await getPublicJob((await params).id);
  return { title: j ? `${j.title} at ${j.org.name}` : "Job not found" };
}

export default async function PublicJob({ params }: { params: Promise<{ id: string }> }) {
  const [job, actor] = await Promise.all([getPublicJob((await params).id), getActor()]);
  if (!job) notFound();
  const studentJobUrl = `/student/jobs/${job.id}?apply=1`;

  // The Apply button depends on who is viewing.
  let apply: React.ReactNode;
  if (!actor) {
    apply = (
      <div className="space-y-2">
        <Button asChild size="lg" className="w-full"><Link href={`/login?as=student&next=${encodeURIComponent(studentJobUrl)}`}>Apply now</Link></Button>
        <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3" /> You&apos;ll sign in as a student first</p>
      </div>
    );
  } else if (actor.role === "STUDENT") {
    apply = <Button asChild size="lg" className="w-full"><Link href={studentJobUrl}>Apply now</Link></Button>;
  } else {
    apply = <p className="rounded-md bg-muted p-3 text-center text-sm text-muted-foreground">You&apos;re signed in as a {actor.role.replace("_", " ").toLowerCase()} account. Sign in with a student account to apply.</p>;
  }

  return (
    <div className="container py-8">
      <Link href="/jobs" className="text-sm text-muted-foreground hover:text-foreground">← All jobs</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary">{initials(job.org.name)}</div>
              <div className="min-w-0">
                <h1 className="text-2xl font-bold">{job.title}</h1>
                <p className="text-muted-foreground">{job.org.name}{job.department && ` · ${job.department}`}</p>
                <div className="mt-3 flex flex-wrap gap-1.5"><Badge variant="secondary">{humanize(job.employmentType)}</Badge><Badge variant="outline">{humanize(job.workMode)}</Badge>{job.experienceMin === 0 && <Badge variant="success">Freshers welcome</Badge>}</div>
              </div>
            </div>
            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{job.location}</div>
              <div className="flex items-center gap-2"><Briefcase className="h-4 w-4 text-muted-foreground" />{pay(job)}</div>
              <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" />{job.vacancies} opening{job.vacancies > 1 ? "s" : ""} · {job.experienceMin}{job.experienceMax ? `–${job.experienceMax}` : "+"} yrs experience</div>
              <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />{job.deadline ? `Apply by ${formatDate(job.deadline)}` : "Open until filled"} · posted {timeAgo(job.publishedAt ?? job.createdAt)}</div>
            </div>
          </div>
          <section className="rounded-xl border bg-card p-6"><h2 className="mb-3 text-lg font-semibold">About the role</h2><p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p></section>
          {job.responsibilities && <section className="rounded-xl border bg-card p-6"><h2 className="mb-3 text-lg font-semibold">Responsibilities</h2><p className="whitespace-pre-line text-sm leading-relaxed">{job.responsibilities}</p></section>}
          {(job.minCgpa || job.graduationYears.length > 0 || job.eligibleDepartments.length > 0 || job.eligibility) && (
            <section className="rounded-xl border bg-card p-6"><h2 className="mb-3 text-lg font-semibold">Eligibility</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {job.minCgpa && <li>Minimum CGPA {job.minCgpa.toString()}</li>}
                {job.graduationYears.length > 0 && <li>Batches: {job.graduationYears.join(", ")}</li>}
                {job.eligibleDepartments.length > 0 && <li>Departments: {job.eligibleDepartments.join(", ")}</li>}
                {job.maxBacklogs != null && <li>Max {job.maxBacklogs} active backlogs</li>}
                {job.eligibility && <li>{job.eligibility}</li>}
              </ul>
            </section>
          )}
          {job.skills.length > 0 && <section className="rounded-xl border bg-card p-6"><h2 className="mb-3 text-lg font-semibold">Skills</h2><div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div></section>}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-3 text-sm font-semibold">Interested in this role?</div>
            {apply}
            {job.questions.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Includes {job.questions.length} short screening question{job.questions.length > 1 ? "s" : ""}.</p>}
          </div>
          <div className="rounded-xl border bg-card p-5 text-sm">
            <div className="mb-2 flex items-center gap-2 font-semibold"><Building2 className="h-4 w-4" />{job.org.name}</div>
            <p className="text-muted-foreground">{[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}</p>
            {job.org.description && <p className="mt-2">{job.org.description}</p>}
            {job.org.website && <a href={job.org.website} target="_blank" rel="noreferrer" className="mt-2 block text-primary hover:underline">{job.org.website}</a>}
            <Link href={`/jobs?company=${encodeURIComponent(job.org.name)}`} className="mt-3 block font-medium text-primary hover:underline">More jobs at {job.org.name} →</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

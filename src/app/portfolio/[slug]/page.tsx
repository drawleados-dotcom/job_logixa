import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink, Code2 as Github, Paperclip } from "lucide-react";
import { getPublicPortfolio, withProjectUrls } from "@/lib/services/student";
import { assetUrl } from "@/lib/storage";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { projectKindLine } from "@/app/student/portfolio/project-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPublicPortfolio((await params).slug);
  return { title: p ? `${p.user.name} – Portfolio` : "Portfolio", robots: { index: false } };
}

export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicPortfolio((await params).slug);
  if (!p) notFound();
  const [avatar, projects] = await Promise.all([assetUrl(p.user.avatarKey), Promise.all(p.projects.map(withProjectUrls))]);
  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar name={p.user.name} src={avatar} className="h-20 w-20 text-xl" />
          <h1 className="text-3xl font-bold">{p.user.name}</h1>
          {p.headline && <p className="text-muted-foreground">{p.headline}</p>}
          <p className="text-sm text-muted-foreground">{[p.department?.name, p.college?.name, p.city].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap justify-center gap-1.5">{p.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
          <div className="flex gap-4 text-sm">{p.githubUrl && <a href={p.githubUrl} className="text-primary hover:underline">GitHub</a>}{p.linkedinUrl && <a href={p.linkedinUrl} className="text-primary hover:underline">LinkedIn</a>}{p.websiteUrl && <a href={p.websiteUrl} className="text-primary hover:underline">Website</a>}</div>
        </div>
        {p.bio && <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed">{p.bio}</p>}
        {p.projects.length > 0 && <h2 className="mb-4 mt-10 text-lg font-semibold">Projects</h2>}
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((pr) => (
            <div key={pr.id} className="overflow-hidden rounded-3xl border border-black/[0.05] bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {pr.coverUrl && <img src={pr.coverUrl} alt={pr.title} className="h-40 w-full object-cover" />}
              <div className="p-4">
                <h3 className="break-words font-semibold">{pr.title}</h3>
                {projectKindLine(pr) && <p className="text-xs text-muted-foreground">{projectKindLine(pr)}</p>}
                {pr.description && <p className="mt-1 text-sm text-muted-foreground">{pr.description}</p>}
                {[["Contribution", pr.contribution], ["Outcome", pr.outcome]].map(([label, text]) => text && <p key={label} className="mt-1.5 whitespace-pre-line break-words text-sm"><b className="font-medium">{label}:</b> {text}</p>)}
                <div className="mt-2 flex flex-wrap gap-1">{pr.skills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</div>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {pr.githubUrl && <a href={pr.githubUrl} className="inline-flex items-center gap-1 text-primary"><Github className="h-4 w-4" /> Code</a>}
                  {pr.liveUrl && <a href={pr.liveUrl} className="inline-flex items-center gap-1 text-primary"><ExternalLink className="h-4 w-4" /> Live</a>}
                  {pr.evidence.map((f) => <a key={f.key} href={f.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-primary"><Paperclip className="h-4 w-4 shrink-0" /> <span className="truncate">{f.name}</span></a>)}
                </div>
              </div>
            </div>
          ))}
        </div>
        {(p.experiences.length > 0 || p.internships.length > 0) && <h2 className="mb-4 mt-10 text-lg font-semibold">Experience</h2>}
        <div className="space-y-3">
          {p.experiences.map((e) => <div key={e.id} className="rounded-2xl border bg-card p-4"><div className="font-medium">{e.title} · {e.company}</div><div className="text-xs text-muted-foreground">{formatDate(e.startDate, "MMM yyyy")} – {e.current ? "Present" : formatDate(e.endDate, "MMM yyyy")}</div></div>)}
        </div>
        {p.certifications.length > 0 && <><h2 className="mb-4 mt-10 text-lg font-semibold">Certifications</h2><ul className="list-disc space-y-1 pl-5 text-sm">{p.certifications.map((c) => <li key={c.id}>{c.name}{c.issuer && ` – ${c.issuer}`}</li>)}</ul></>}
        {p.achievements.length > 0 && <><h2 className="mb-4 mt-10 text-lg font-semibold">Achievements</h2><ul className="list-disc space-y-1 pl-5 text-sm">{p.achievements.map((a) => <li key={a.id}>{a.title}</li>)}</ul></>}
        <p className="mt-12 text-center text-xs text-muted-foreground">Portfolio powered by Talentsphere</p>
      </div>
    </div>
  );
}

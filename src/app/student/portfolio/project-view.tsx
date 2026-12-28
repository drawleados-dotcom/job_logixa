import { Code2, ExternalLink, FileText, FolderGit2, ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { projectStatusLabel, projectTypeLabel } from "@/lib/projects";
import { cn, formatDate } from "@/lib/utils";

export type ProjectShown = {
  title: string; projectType?: string | null; status?: string | null; category?: string | null; role?: string | null;
  startDate?: Date | string | null; endDate?: Date | string | null; skills: string[];
  description?: string | null; contribution?: string | null; outcome?: string | null; githubUrl?: string | null; liveUrl?: string | null;
};
type Evidence = { name: string; url?: string; mimeType: string };

const webUrl = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);
export const projectKindLine = (p: Pick<ProjectShown, "projectType" | "status">) => {
  const type = projectTypeLabel(p.projectType);
  return [type && (/project$/i.test(type) ? type : `${type} project`), projectStatusLabel(p.status)].filter(Boolean).join(" · ");
};

/** The project's first picture, or its title on navy when it has none. */
function Cover({ title, src, className }: { title: string; src?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt={`Cover of ${title}`} className={cn("w-full rounded-2xl border bg-muted object-cover", className)} />;
  return (
    <div className={cn("flex w-full flex-col justify-between rounded-2xl bg-gradient-to-br from-brand-navy to-brand-teal p-5 text-white", className)}>
      <FolderGit2 aria-hidden="true" className="h-7 w-7 opacity-80" />
      <span aria-hidden="true" className="line-clamp-2 break-words font-display text-lg font-semibold">{title}</span>
    </div>
  );
}

const Links = ({ p, evidence }: { p: ProjectShown; evidence: Evidence[] }) => {
  const item = "inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm font-medium";
  if (!webUrl(p.githubUrl) && !webUrl(p.liveUrl) && !evidence.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {webUrl(p.githubUrl) && <a href={webUrl(p.githubUrl)!} target="_blank" rel="noreferrer" className={cn(item, "hover:bg-muted")}><Code2 className="h-4 w-4" /> Code</a>}
      {webUrl(p.liveUrl) && <a href={webUrl(p.liveUrl)!} target="_blank" rel="noreferrer" className={cn(item, "hover:bg-muted")}><ExternalLink className="h-4 w-4" /> Live demo</a>}
      {evidence.map((f, i) => {
        const Icon = f.mimeType.startsWith("image/") ? ImageIcon : FileText;
        const inner = <><Icon className="h-4 w-4 shrink-0" /> <span className="truncate">{f.name}</span></>;
        return f.url ? <a key={i} href={f.url} target="_blank" rel="noreferrer" className={cn(item, "hover:bg-muted")}>{inner}</a> : <span key={i} className={item}>{inner}</span>;
      })}
    </div>
  );
};

/** A project as others see it. `compact`: the preview beside the form. `titled`: off where the page already has the title. */
export function ProjectView({ p, coverUrl, evidence = [], compact, titled = true }: { p: ProjectShown; coverUrl?: string | null; evidence?: Evidence[]; compact?: boolean; titled?: boolean }) {
  const title = p.title.trim() || "Your project title";
  const month = (d?: Date | string | null) => (d && !Number.isNaN(new Date(d).getTime()) ? formatDate(d, "MMM yyyy") : null);
  const period = [month(p.startDate), month(p.endDate)].filter(Boolean).join(" – ");
  const parts: [string, string | null | undefined][] = compact ? [["My contribution", p.contribution], ["Project outcome", p.outcome]] : [["Summary", p.description], ["My contribution", p.contribution], ["Project outcome", p.outcome]];
  const skills = p.skills.length > 0 && <ul aria-label="Skills used" className="flex flex-wrap gap-2">{p.skills.map((s) => <li key={s}><Badge variant="secondary">{s}</Badge></li>)}</ul>;
  if (compact)
    return (
      <div className="min-w-0 space-y-3">
        <Cover title={title} src={coverUrl} className="h-52" />
        <div>
          <h3 className="break-words text-lg font-semibold leading-tight">{title}</h3>
          {projectKindLine(p) && <p className="mt-0.5 text-sm text-muted-foreground">{projectKindLine(p)}</p>}
        </div>
        {skills}
        {parts.map(([label, text]) => text?.trim() && <p key={label} className="whitespace-pre-line break-words text-sm"><b className="font-semibold">{label}:</b> {text}</p>)}
      </div>
    );
  return (
    <div className="min-w-0 space-y-6">
      <Cover title={title} src={coverUrl} className="h-56 sm:h-80" />
      <div>
        {titled && <h2 className="mb-1 break-words font-display text-2xl font-medium tracking-tight">{title}</h2>}
        <p className="text-sm text-muted-foreground">{[projectKindLine(p), p.category, p.role, period].filter(Boolean).join(" · ")}</p>
      </div>
      {skills}
      {parts.map(([label, text]) => text?.trim() && <div key={label}><h3 className="text-sm font-semibold">{label}</h3><p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed">{text}</p></div>)}
      <Links p={p} evidence={evidence} />
    </div>
  );
}

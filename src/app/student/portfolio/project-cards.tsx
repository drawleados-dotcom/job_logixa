import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Project } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { projectStatusLabel } from "@/lib/projects";
import { textLink } from "../resumes/parts";

/** The student's own projects, drafts and hidden ones included. */
export function ProjectCards({ projects }: { projects: Project[] }) {
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {projects.map((p) => (
        <li key={p.id} className="flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5">
          <h3 className="break-words font-semibold leading-snug">{p.title}</h3>
          {p.skills.length > 0 && <p className="mt-1.5 break-words text-sm">{p.skills.slice(0, 4).join(" · ")}</p>}
          <p className="mt-2 line-clamp-2 break-words text-sm text-muted-foreground">{p.description || "No description yet."}</p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
            {projectStatusLabel(p.status) && <Badge variant={p.status === "COMPLETED" ? "success" : "secondary"}>{projectStatusLabel(p.status)}</Badge>}
            {p.draft ? <Badge variant="warning">Draft</Badge> : !p.published && <Badge variant="secondary">Hidden from portfolio</Badge>}
          </div>
          <Link href={p.draft ? `/student/portfolio/${p.id}/edit` : `/student/portfolio/${p.id}`} aria-label={`${p.draft ? "Continue" : "View"} ${p.title}`} className={`mt-3 inline-flex items-center gap-0.5 self-start text-sm ${textLink}`}>{p.draft ? "Continue Editing" : "View Project"} <ChevronRight className="h-4 w-4" /></Link>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { NotFoundError } from "@/lib/errors";
import { isOnResume } from "@/lib/projects";
import { getProject } from "@/lib/services/student";
import { deleteSectionAction } from "@/server/actions/student";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResumePageHeader } from "../../resumes/parts";
import { ProjectView } from "../project-view";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("STUDENT");
  const p = await getProject(actor, (await params).id).catch((e) => { if (e instanceof NotFoundError) notFound(); throw e; });
  const shown: [string, boolean][] = [["In my portfolio", p.published], ["Available for resumes", isOnResume(p)], ["Visible to employers", p.visibleToEmployers ?? p.published]];
  return (
    <>
      <ResumePageHeader title={p.title} actions={<>
        <ActionButton variant="ghost" className="text-destructive" confirm={`Delete this project? "${p.title}" and its files are removed for good.`} action={deleteSectionAction.bind(null, "project", p.id)} redirectTo="/student/resumes"><Trash2 /> Delete</ActionButton>
        <Button asChild><Link href={`/student/portfolio/${p.id}/edit`}><Pencil /> Edit project</Link></Button>
      </>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {p.draft ? <Badge variant="warning">Draft: only you can see it</Badge> : shown.map(([label, on]) => <Badge key={label} variant={on ? "success" : "secondary"}>{label}: {on ? "yes" : "no"}</Badge>)}
      </div>
      <div className="panel max-w-4xl p-5 sm:p-7"><ProjectView titled={false} p={p} coverUrl={p.coverUrl} evidence={p.evidence} /></div>
    </>
  );
}

import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { NotFoundError } from "@/lib/errors";
import { aiResumeToolsOn } from "@/lib/services/ai";
import { getProject } from "@/lib/services/student";
import { ProjectForm } from "../../project-form";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("STUDENT");
  const project = await getProject(actor, (await params).id).catch((e) => { if (e instanceof NotFoundError) notFound(); throw e; });
  return <ProjectForm key={project.id} project={project} ai={await aiResumeToolsOn()} />;
}

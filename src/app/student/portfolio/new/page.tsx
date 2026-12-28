import { requirePortal } from "@/lib/auth/current";
import { aiResumeToolsOn } from "@/lib/services/ai";
import { ProjectForm } from "../project-form";

export default async function NewProjectPage() {
  await requirePortal("STUDENT");
  return <ProjectForm ai={await aiResumeToolsOn()} />;
}

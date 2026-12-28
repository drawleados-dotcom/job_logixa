import Link from "next/link";
import { FolderGit2, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requirePortal } from "@/lib/auth/current";
import { listProjects } from "@/lib/services/student";
import { EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Box, ResumePageHeader } from "../resumes/parts";
import { PortfolioSettings } from "./client";
import { ProjectCards } from "./project-cards";

export default async function PortfolioPage() {
  const actor = await requirePortal("STUDENT");
  const [p, projects] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({ where: { id: actor!.studentId! }, select: { portfolioPublished: true, portfolioSlug: true } }),
    listProjects(actor),
  ]);
  return (
    <>
      <ResumePageHeader title="Public Portfolio" here="Public Portfolio" description="Share your work with one link. Your contact details are never shown on it." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <Box title="Your link"><PortfolioSettings published={p.portfolioPublished} slug={p.portfolioSlug ?? ""} baseUrl={`${env.appUrl}/portfolio/`} /></Box>
        <Box title="All projects" actions={<Button asChild><Link href="/student/portfolio/new"><Plus /> Add Project</Link></Button>}>
          {projects.length === 0 ? <EmptyState icon={FolderGit2} title="No projects yet" description="Show what you built, what you contributed and what you achieved." /> : <ProjectCards projects={projects} />}
        </Box>
      </div>
    </>
  );
}

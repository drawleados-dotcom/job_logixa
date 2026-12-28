import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requirePortal } from "@/lib/auth/current";
import { assetUrl } from "@/lib/storage";
import { PageHeader } from "@/components/app/page";
import { PageTabs, RESUME_TABS } from "@/components/app/page-tabs";
import { PortfolioClient } from "./client";

export default async function PortfolioPage() {
  const actor = await requirePortal("STUDENT");
  const p = await db.studentProfile.findUniqueOrThrow({ where: { id: actor!.studentId! }, include: { projects: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] } } });
  const projects = await Promise.all(p.projects.map(async (pr) => ({ ...pr, imageUrl: await assetUrl(pr.imageKey) })));
  return (
    <>
      <PageHeader title="Portfolio" compact description="Showcase your projects. Publish to get a shareable public URL (contact details are never shown publicly)." />
      <PageTabs {...RESUME_TABS} current="/student/portfolio" />
      <PortfolioClient published={p.portfolioPublished} slug={p.portfolioSlug ?? ""} baseUrl={`${env.appUrl}/portfolio/`} projects={JSON.parse(JSON.stringify(projects))} />
    </>
  );
}

import type { Metadata } from "next";
import { getLanding, hiringCompanyCount, openJobsPreview } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { DummyLandingPage } from "@/components/site/dummy-landing-page";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  robots: { index: false, follow: false },
};

/** A copy of the home page to try changes on. It shows the published landing content through its own copy of the component. */
export default async function Dummy() {
  const [content, hiring, jobs] = await Promise.all([getLanding(), hiringCompanyCount(), openJobsPreview()]);
  // Asks for Arial and 50px side space on this page (globals.css); a marker beside the sections, so they stay #main's direct children
  return <><span data-type="arial" data-gutter="50" hidden /><DummyLandingPage content={content} hiring={hiring} jobs={jobs} /></>;
}

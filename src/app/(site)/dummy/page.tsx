import type { Metadata } from "next";
import { getLanding } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { DummyLandingPage } from "@/components/site/dummy-landing-page";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  robots: { index: false, follow: false },
};

/** The address the home page's design was tried out on: the same page as /, kept out of search results. */
export default async function Dummy() {
  const content = await getLanding();
  // Asks for Arial and 50px side space on this page (globals.css); a marker beside the sections, so they stay #main's direct children
  return <><span data-type="arial" data-gutter="50" hidden /><DummyLandingPage content={content} /></>;
}

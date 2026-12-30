import type { Metadata } from "next";
import { getLanding } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { DummyLandingPage } from "@/components/site/dummy-landing-page";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, description: SITE_BRAND.description },
};

/**
 * The home page: the design tried out on /dummy, which still shows it too. Most of its words are in its components; from
 * Content & CMS → Landing page it takes the order of the sections, which are hidden, and their names in the menu.
 */
export default async function Home() {
  const content = await getLanding();
  // Asks for Arial and 50px side space (globals.css); a marker beside the sections, so they stay #main's direct children
  return <><span data-type="arial" data-gutter="50" hidden /><DummyLandingPage content={content} /></>;
}

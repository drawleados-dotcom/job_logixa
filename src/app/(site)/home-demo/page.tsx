import type { Metadata } from "next";
import { getLanding, hiringCompanyCount } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { LandingPage } from "@/components/site/landing-page";

export const metadata: Metadata = {
  title: { absolute: `Demo · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
  // A copy of the home page: kept out of search results so it doesn't compete with it.
  robots: { index: false, follow: false },
};

/**
 * A copy of the home page (app/(site)/page.tsx) at /home-demo, with the site's header and footer from the
 * (site) layout. It shows the same published content (Content & CMS → Landing page).
 */
export default async function HomeDemo() {
  const [content, hiring] = await Promise.all([getLanding(), hiringCompanyCount()]);
  return <LandingPage content={content} hiring={hiring} />;
}

import type { Metadata } from "next";
import { getLanding, hiringCompanyCount } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { LandingPage } from "@/components/site/landing-page";
import { EcosystemHero } from "@/components/site/ecosystem-hero";

export const metadata: Metadata = {
  title: { absolute: `Demo · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
  // A trial of the home page: kept out of search results so it doesn't compete with it.
  robots: { index: false, follow: false },
};

/**
 * A trial of a new top for the home page, at /home-demo, with the site's header and footer from the (site)
 * layout: the split hero and the three portal cards (components/site/ecosystem-hero.tsx) in place of the
 * home page's hero, then the rest of the published sections (Content & CMS → Landing page).
 */
export default async function HomeDemo() {
  const [content, hiring] = await Promise.all([getLanding(), hiringCompanyCount()]);
  return (
    <>
      <EcosystemHero hiring={hiring} />
      {/* The hero and "Who we serve" are drawn above in this page's own design */}
      <LandingPage content={{ ...content, hidden: [...content.hidden, "home", "who"] }} hiring={hiring} />
    </>
  );
}

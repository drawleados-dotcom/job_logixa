import type { Metadata } from "next";
import { SITE_BRAND } from "@/lib/brand";
import { DemoLandingPage } from "@/components/site/demo-landing-page";

export const metadata: Metadata = {
  title: { absolute: `Demo · ${SITE_BRAND.name}` },
  description: "TalentSphere connects students looking for work, colleges managing placements, and employers ready to hire, all in one place.",
  // A trial of the home page: kept out of search results so it doesn't compete with it.
  robots: { index: false, follow: false },
};

/** A trial of a new home page, at /home-demo, with the site's header and footer from the (site) layout. */
export default function HomeDemo() {
  return <DemoLandingPage />;
}

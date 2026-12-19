import type { Metadata } from "next";
import { publicContent } from "@/lib/services/platform";
import { getLanding } from "@/lib/services/landing";
import { SITE_BRAND } from "@/lib/brand";
import { LandingPage } from "@/components/site/landing-page";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, description: SITE_BRAND.description },
};

/** The whole public website: one page whose sections are the menu. Admins edit it in Content & CMS → Landing page. */
export default async function Home() {
  const [content, [banner]] = await Promise.all([getLanding(), publicContent("BANNER")]);
  return <LandingPage content={content} banner={banner?.title} />;
}

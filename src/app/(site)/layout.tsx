import type { Metadata } from "next";
import { SITE_BRAND } from "@/lib/brand";
import { SiteHeader, SiteFooter } from "@/components/site/header";
import { FooterSpot } from "@/components/site/contact-footer";
import { getLanding } from "@/lib/services/landing";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, template: `%s · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: SITE_BRAND.name, description: SITE_BRAND.description },
};

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const landing = await getLanding();
  return (
    <div className="flex min-h-screen flex-col bg-card">
      <SiteHeader landing={landing} />
      <main id="main" className="flex-1">{children}</main>
      <FooterSpot><SiteFooter landing={landing} /></FooterSpot>
    </div>
  );
}

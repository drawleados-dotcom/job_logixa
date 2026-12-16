import type { Metadata } from "next";
import { SITE_BRAND } from "@/lib/brand";
import { SiteHeader, SiteFooter } from "@/components/site/header";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, template: `%s · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: SITE_BRAND.name, description: SITE_BRAND.description },
};

export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-card">
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

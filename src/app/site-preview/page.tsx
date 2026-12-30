import type { Metadata } from "next";
import Link from "next/link";
import { requirePortal } from "@/lib/auth/current";
import { getLandingDraft } from "@/lib/services/landing";
import { SiteFooter, SiteHeader } from "@/components/site/header";
import { DummyLandingPage } from "@/components/site/dummy-landing-page";

export const metadata: Metadata = { title: "Landing page preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The landing page as the saved draft has it, for admins only. Visitors keep seeing the published one. */
export default async function SitePreview() {
  const actor = await requirePortal("SUPER_ADMIN");
  const content = await getLandingDraft(actor);
  return (
    <div className="flex min-h-screen flex-col bg-card">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-primary px-4 py-2.5 text-center text-sm text-primary-foreground">
        Preview of the saved draft. Visitors don&apos;t see this yet. <Link href="/admin/content/landing" className="font-semibold underline">Back to the editor</Link>
      </div>
      <SiteHeader landing={content} />
      <main id="main" className="flex-1"><span data-type="arial" data-gutter="50" hidden /><DummyLandingPage content={content} /></main>
      <SiteFooter landing={content} />
    </div>
  );
}

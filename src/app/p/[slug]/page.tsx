import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicProfileView } from "@/components/app/public-profile-view";
import { getPublicProfile } from "@/lib/services/student";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPublicProfile((await params).slug);
  return { title: p ? `${p.user.name} – Profile` : "Profile", robots: { index: false } };
}

/** The student's public profile, for anyone with the link. The portfolio is its own page, /portfolio/…. */
export default async function PublicProfile({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicProfile((await params).slug);
  if (!p) notFound();
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <PublicProfileView p={p} portfolioHref={`/portfolio/${p.portfolioSlug}`} />
        <p className="pt-8 text-center text-xs text-muted-foreground">Public profile on <Link href="/" className="font-medium text-primary hover:underline">Talentsphere</Link></p>
      </main>
    </div>
  );
}

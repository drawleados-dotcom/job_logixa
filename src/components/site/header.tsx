import Link from "next/link";
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";
import { SITE_BRAND } from "@/lib/brand";
import { Logo } from "@/components/brand/logo";
import { MobileNav } from "./mobile-nav";
import { SiteNav, type SiteLink } from "./site-nav";
import { SignInMenu } from "./sign-in-menu";

export const SITE_NAV: SiteLink[] = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/for-students", label: "Students", children: [{ href: "/jobs", label: "Jobs" }, { href: "/internships", label: "Internships" }, { href: "/for-students", label: "For students" }] },
  { href: "/for-colleges", label: "Colleges" },
  { href: "/for-employers", label: "Corporates" },
  { href: "/#training", label: "Training" },
  { href: "/contact", label: "Contact Us" },
];

/** Floating pill navigation bar. */
export async function SiteHeader() {
  const actor = await getActor();
  const dashboard = actor ? (actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding") : null;
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <div className="relative mx-auto flex h-16 max-w-[1320px] items-center gap-3 rounded-full bg-card/90 pl-5 pr-2 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.05] backdrop-blur-md">
        <Logo brand="site" />
        <SiteNav links={SITE_NAV} />
        <div className="ml-auto hidden items-center gap-2 sm:flex lg:ml-0">
          {dashboard ? (
            <Link href={dashboard} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary pl-5 pr-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <LayoutDashboard className="h-4 w-4" /> My dashboard <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal"><ArrowUpRight className="h-4 w-4" /></span>
            </Link>
          ) : (
            <>
              <SignInMenu />
              <Link href="/login?as=student" className="inline-flex h-12 items-center whitespace-nowrap gap-2 rounded-full bg-primary pl-5 pr-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                Get started <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal"><ArrowUpRight className="h-4 w-4" /></span>
              </Link>
            </>
          )}
        </div>
        <MobileNav links={SITE_NAV} dashboard={dashboard} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  const cols: { title: string; links: [string, string][] }[] = [
    { title: "Explore", links: [["/jobs", "Jobs & Internships"], ["/#training", "Training & Projects"]] },
    { title: "Who We Serve", links: [["/for-students", "Students"], ["/for-colleges", "Colleges"], ["/for-employers", "Corporates"]] },
    { title: "Company", links: [["/about", "About Us"], ["/contact", "Contact Us"], ["/faqs", "FAQs"], ["/help", "Help Center"]] },
    { title: "Legal", links: [["/privacy", "Privacy Policy"], ["/terms", "Terms & Conditions"]] },
  ];
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid grid-cols-2 gap-10 px-4 py-14 md:grid-cols-[1.8fr_repeat(4,1fr)]">
          <div className="col-span-2 space-y-4 md:col-span-1">
            <Logo brand="site" tone="dark" />
            <p className="text-sm"><span className="block font-semibold">{SITE_BRAND.tagline}</span>{SITE_BRAND.message}</p>
            <p className="max-w-xs text-sm text-primary-foreground/70">We are building an integrated career development and recruitment ecosystem that connects students, educational institutions, training providers and corporates. Our mission is to improve employability, strengthen industry-academia connections and create meaningful career opportunities.</p>
            <Link href="/#who" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-teal pl-5 pr-1.5 text-sm font-medium text-white hover:bg-brand-teal/90">
              Join Our Ecosystem <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20"><ArrowUpRight className="h-4 w-4" /></span>
            </Link>
          </div>
          {cols.map((c) => (
            <div key={c.title} className="space-y-2.5 text-sm">
              <div className="text-sm font-semibold">{c.title}</div>
              {c.links.map(([h, l]) => <Link key={h} href={h} className="block text-primary-foreground/80 transition-colors hover:text-white">{l}</Link>)}
            </div>
          ))}
        </div>
        <div className="mx-4 border-t border-white/10 py-6 text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} {SITE_BRAND.name}. All rights reserved. A subsidiary of <span className="font-semibold uppercase">{SITE_BRAND.parent}</span>.
        </div>
      </div>
    </footer>
  );
}

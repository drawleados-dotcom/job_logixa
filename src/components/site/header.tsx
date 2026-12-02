import Link from "next/link";
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";
import { BRAND } from "@/lib/brand";
import { Logo } from "@/components/brand/logo";
import { MobileNav } from "./mobile-nav";
import { SignInMenu } from "./sign-in-menu";

export const SITE_NAV = [
  { href: "/jobs", label: "Jobs" },
  { href: "/internships", label: "Internships" },
  { href: "/for-students", label: "Students" },
  { href: "/for-colleges", label: "Colleges" },
  { href: "/for-employers", label: "Employers" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** Floating pill navigation bar. */
export async function SiteHeader() {
  const actor = await getActor();
  const dashboard = actor ? (actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding") : null;
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <div className="relative mx-auto flex h-16 max-w-[1320px] items-center gap-3 rounded-full bg-card/90 pl-5 pr-2 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.05] backdrop-blur-md">
        <Logo />
        <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 text-sm lg:flex">
          {SITE_NAV.map((n) => <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-foreground/75 transition-colors hover:bg-muted hover:text-foreground">{n.label}</Link>)}
        </nav>
        <div className="ml-auto hidden items-center gap-2 sm:flex lg:ml-0">
          {dashboard ? (
            <Link href={dashboard} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary pl-5 pr-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <LayoutDashboard className="h-4 w-4" /> My dashboard <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal"><ArrowUpRight className="h-4 w-4" /></span>
            </Link>
          ) : (
            <>
              <SignInMenu />
              <Link href="/register" className="inline-flex h-12 items-center gap-2 rounded-full bg-primary pl-5 pr-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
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
    { title: "Opportunities", links: [["/jobs", "Jobs"], ["/internships", "Internships"], ["/jobs?mode=REMOTE", "Remote roles"], ["/register?type=STUDENT", "Create a student profile"]] },
    { title: "Who it's for", links: [["/for-students", "For students"], ["/for-colleges", "For colleges"], ["/for-employers", "For employers"], ["/register?type=COMPANY", "Post a job"]] },
    { title: "Company", links: [["/about", "About us"], ["/contact", "Contact us"], ["/faqs", "FAQs"], ["/help", "Help center"]] },
    { title: "Legal", links: [["/privacy", "Privacy policy"], ["/terms", "Terms of service"]] },
  ];
  return (
    <footer className="mt-24 px-3 pb-3 sm:px-4">
      <div className="relative mx-auto max-w-[1320px] overflow-hidden rounded-[2.5rem] bg-primary text-primary-foreground">
        <div className="grid gap-10 px-8 py-14 md:grid-cols-[1.4fr_repeat(4,1fr)] md:px-12">
          <div className="space-y-4">
            <Logo tone="dark" />
            <p className="max-w-xs text-sm text-primary-foreground/70">{BRAND.tagline}. Jobs, internships and campus placements on one platform.</p>
            <Link href="/register" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-teal pl-5 pr-1.5 text-sm font-medium text-white hover:bg-brand-teal/90">
              Join Logixa free <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20"><ArrowUpRight className="h-4 w-4" /></span>
            </Link>
          </div>
          {cols.map((c) => (
            <div key={c.title} className="space-y-2.5 text-sm">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground/50">{c.title}</div>
              {c.links.map(([h, l]) => <Link key={h} href={h} className="block text-primary-foreground/80 transition-colors hover:text-white">{l}</Link>)}
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="pointer-events-none select-none px-8 font-display text-[18vw] font-semibold leading-[0.8] tracking-tighter text-white/[0.05] md:px-12 lg:text-[13rem]">LOGIXA</div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-8 py-5 text-xs text-primary-foreground/60 md:px-12">
          <span>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</span>
          <span>Place lists from <a href="https://www.geonames.org" className="underline hover:text-white">GeoNames</a> (CC BY 4.0) and Wikidata · Photos from Unsplash</span>
        </div>
      </div>
    </footer>
  );
}

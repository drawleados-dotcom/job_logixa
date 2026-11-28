import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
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

export async function SiteHeader() {
  const actor = await getActor();
  const dashboard = actor ? (actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding") : null;
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <div className="container flex h-16 items-center gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-0.5 text-sm lg:flex">
          {SITE_NAV.map((n) => <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 text-foreground/80 hover:bg-muted hover:text-foreground">{n.label}</Link>)}
        </nav>
        <div className="ml-auto hidden items-center gap-2 sm:flex">
          {dashboard ? (
            <Link href={dashboard} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <LayoutDashboard className="h-4 w-4" /> My dashboard
            </Link>
          ) : (
            <>
              <SignInMenu />
              <Link href="/register" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Get started</Link>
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
    <footer className="mt-16 border-t bg-card">
      <div className="container grid gap-8 py-12 text-sm md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-muted-foreground">{BRAND.tagline}. Jobs, internships and campus placements on one platform.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title} className="space-y-2">
            <div className="font-semibold">{c.title}</div>
            {c.links.map(([h, l]) => <Link key={h} href={h} className="block text-muted-foreground hover:text-foreground">{l}</Link>)}
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="container flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</span>
          <span>IT services · Staffing · Lead generation</span>
        </div>
      </div>
    </footer>
  );
}

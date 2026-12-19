import Link from "next/link";
import { ArrowUp, ArrowUpRight, LayoutDashboard } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";
import { SITE_BRAND } from "@/lib/brand";
import { landingMenu, type LandingContent } from "@/lib/landing/schema";
import { Logo } from "@/components/brand/logo";
import { MobileNav } from "./mobile-nav";
import { SiteNav } from "./site-nav";
import { SignInMenu } from "./sign-in-menu";

/** Floating pill navigation bar. `landing`: the page whose sections are the menu. */
export async function SiteHeader({ landing }: { landing: LandingContent }) {
  const actor = await getActor();
  const sections = landingMenu(landing);
  const dashboard = actor ? (actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding") : null;
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <div className="relative mx-auto flex h-16 max-w-[1320px] items-center gap-3 rounded-full bg-card/90 pl-5 pr-2 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.05] backdrop-blur-md">
        <Logo brand="site" />
        <SiteNav sections={sections} label="Main" className="mx-auto hidden items-center text-sm xl:flex" linkClassName="px-2.5 py-2" />
        <div className="ml-auto hidden items-center gap-2 sm:flex xl:ml-0">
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
        <MobileNav sections={sections} dashboard={dashboard} />
      </div>
    </header>
  );
}

/** Brand marks for the footer (lucide has no brand icons). */
const SOCIAL_ICONS = {
  instagram: { label: "Instagram", path: "M12 2.2c3.2 0 3.6 0 4.8.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s0 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58 0-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.21 15.58 2.2 15.2 2.2 12s0-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.2 8.8 2.2 12 2.2Zm0 1.8c-3.15 0-3.5 0-4.74.07-.98.04-1.5.2-1.86.34-.47.18-.8.4-1.15.75-.35.35-.57.68-.75 1.15-.14.35-.3.88-.34 1.86C3.1 8.5 3.1 8.85 3.1 12s0 3.5.07 4.74c.04.98.2 1.5.34 1.86.18.47.4.8.75 1.15.35.35.68.57 1.15.75.35.14.88.3 1.86.34 1.24.06 1.59.07 4.74.07s3.5 0 4.74-.07c.98-.04 1.5-.2 1.86-.34.47-.18.8-.4 1.15-.75.35-.35.57-.68.75-1.15.14-.35.3-.88.34-1.86.06-1.24.07-1.59.07-4.74s0-3.5-.07-4.74c-.04-.98-.2-1.5-.34-1.86a3.1 3.1 0 0 0-.75-1.15 3.1 3.1 0 0 0-1.15-.75c-.35-.14-.88-.3-1.86-.34C15.5 4 15.15 4 12 4Zm0 3.06a4.94 4.94 0 1 1 0 9.88 4.94 4.94 0 0 1 0-9.88Zm0 1.8a3.14 3.14 0 1 0 0 6.28 3.14 3.14 0 0 0 0-6.28Zm5.13-3.15a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" },
  facebook: { label: "Facebook", path: "M13.5 21.9v-7.4h2.5l.4-2.9h-2.9V9.8c0-.84.24-1.4 1.44-1.4h1.54V5.8a20.6 20.6 0 0 0-2.24-.12c-2.22 0-3.74 1.36-3.74 3.84v2.14H8v2.9h2.5v7.4a10 10 0 1 1 3 0Z" },
  x: { label: "X", path: "M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.32l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.57L16.67 19.2Z" },
} as const;

export function SiteFooter({ landing }: { landing: LandingContent }) {
  const about = landing.sections.footer;
  const cols: { title: string; links: [string, string][] }[] = [
    { title: "Explore", links: [["/register?type=STUDENT", "Students"], ["/register?type=COLLEGE", "Colleges"], ["/#corporates", "Corporates"], ["/#training", "Training & Projects"], ["/student/jobs", "Jobs & Internships"]] },
    { title: "Company", links: [["/#about", "About Us"], ["/contact", "Contact Us"]] },
    { title: "Legal", links: [["/privacy", "Privacy Policy"], ["/terms", "Terms & Conditions"], ["/refund-policy", "Refund Policy"]] },
  ];
  // Links to a section that is hidden on the landing page lead nowhere, so they go too.
  const shown = ([href]: [string, string]) => !landing.hidden.some((id) => href === `/#${id}`);
  const social = (Object.keys(SOCIAL_ICONS) as (keyof typeof SOCIAL_ICONS)[]).filter((k) => about[k]);
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-4 pb-12 pt-16 lg:grid-cols-12 lg:gap-8">
        <div id="about" className="scroll-mt-24 lg:col-span-5">
          <Logo brand="site" tone="dark" />
          <h2 className="mt-7 text-base font-semibold">{about.title}</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-primary-foreground/75">{about.text}</p>
          {social.length > 0 && <ul className="mt-6 flex gap-3" aria-label="Follow us">
            {social.map((k) => (
              <li key={k}>
                <a href={about[k]} target="_blank" rel="noopener noreferrer" aria-label={`${SITE_BRAND.name} on ${SOCIAL_ICONS[k].label}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-brand-teal hover:ring-brand-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px] fill-current"><path d={SOCIAL_ICONS[k].path} /></svg>
                </a>
              </li>
            ))}
          </ul>}
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:col-span-7 lg:pl-8">
          {cols.map((c) => (
            <div key={c.title}>
              <h2 className="text-sm font-semibold">{c.title}</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {c.links.filter(shown).map(([h, l]) => <li key={h}><Link href={h} className="text-primary-foreground/75 transition-colors hover:text-white">{l}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="mx-auto max-w-[1320px] px-4">
        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-xs text-primary-foreground/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE_BRAND.name}. All rights reserved. A subsidiary of <span className="font-semibold uppercase">{SITE_BRAND.parent}</span>.</p>
          <Link href="/#home" className="inline-flex items-center gap-1.5 hover:text-white">Back to top <ArrowUp className="h-3.5 w-3.5" /></Link>
        </div>
      </div>
    </footer>
  );
}

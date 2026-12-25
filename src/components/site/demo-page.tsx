"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * What the shared header and footer do differently on /home-demo: its own menu, "Employers" instead of
 * "Corporates", and links that stay on the page. Every other page keeps them as they are.
 */
export const DEMO_PATH = "/home-demo";

/** The menu on /home-demo: the sections of demo-landing-page.tsx. */
export const DEMO_MENU: [id: string, name: string][] = [["home", "Home"], ["who", "Ecosystem"], ["offer", "Solutions"], ["how", "How It Works"]];

/** Footer links to sections of the home page, and where they lead on /home-demo. */
const DEMO_LINKS: Record<string, string> = { "/#home": "#home", "/#about": "#about", "/#training": "#offer", "/#corporates": "/register?type=COMPANY" };

const employers = (text: string) => text.replace(/corporate/g, "employer").replace(/Corporate/g, "Employer");

/** Text of the header or footer that says "corporate" elsewhere. */
export function SiteWords({ children }: { children: string }) {
  return usePathname() === DEMO_PATH ? employers(children) : children;
}

/** A footer link. */
export function FooterLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const demo = usePathname() === DEMO_PATH;
  return <Link href={(demo && DEMO_LINKS[href]) || href} className={className}>{children}</Link>;
}

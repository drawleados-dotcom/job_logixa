"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * What the shared footer does differently on /home-demo: "Employers" instead of "Corporates", and links that stay
 * on the page. Every other page keeps it as it is. The page's header is its own: demo-header.tsx.
 */
export const DEMO_PATH = "/home-demo";

/** Footer links to sections of the home page, and where they lead on /home-demo. */
const DEMO_LINKS: Record<string, string> = { "/#home": "#home", "/#about": "#about", "/#training": "#offer", "/#corporates": "/register?type=COMPANY" };

const employers = (text: string) => text.replace(/corporate/g, "employer").replace(/Corporate/g, "Employer");

/** Footer text that says "corporate" elsewhere. */
export function SiteWords({ children }: { children: string }) {
  return usePathname() === DEMO_PATH ? employers(children) : children;
}

/** A footer link. */
export function FooterLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const demo = usePathname() === DEMO_PATH;
  return <Link href={(demo && DEMO_LINKS[href]) || href} className={className}>{children}</Link>;
}

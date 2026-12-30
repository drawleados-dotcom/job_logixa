"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_BRAND } from "@/lib/brand";
import { Logo } from "@/components/brand/logo";
import { WRAP } from "./marketing";

const COLUMNS: { title: string; links: [href: string, name: string][] }[] = [
  { title: "Explore", links: [["/register?type=STUDENT", "Students"], ["/register?type=COLLEGE", "Colleges"], ["/register?type=COMPANY", "Employers"], ["/student/jobs", "Jobs & Internships"]] },
  { title: "Company", links: [["/#about", "About Us"], ["/contact", "Contact Us"]] },
  { title: "Legal", links: [["/privacy", "Privacy Policy"], ["/terms", "Terms & Conditions"], ["/refund-policy", "Refund Policy"]] },
];

/** The short footer of the supplied contact design. */
function ContactFooter() {
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className={`${WRAP} grid gap-8 py-8 md:grid-cols-[auto_1fr] md:gap-14`}>
        <div className="md:border-r md:border-white/40 md:pr-14">
          <Logo mark="sphere" tone="dark" />
          <p className="mt-2 text-sm text-primary-foreground/85 md:pl-[58px]">By {SITE_BRAND.parent}</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h2 className="text-base">{c.title}</h2>
              <ul className="mt-2 space-y-1.5 text-[15px]">
                {c.links.map(([href, name]) => <li key={href}><Link href={href} className="text-primary-foreground/85 transition-colors hover:text-white hover:underline">{name}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}

/** The site's footer (children), or /contact's own on that page. */
export function FooterSpot({ children }: { children: React.ReactNode }) {
  return usePathname() === "/contact" ? <ContactFooter /> : children;
}

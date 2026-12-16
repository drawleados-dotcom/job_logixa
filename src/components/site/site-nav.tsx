"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type SiteLink = { href: string; label: string; children?: { href: string; label: string }[] };

/** Main navigation on large screens. The current page is highlighted. */
export function SiteNav({ links }: { links: SiteLink[] }) {
  const path = usePathname();
  const here = (href: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));
  const item = (on: boolean) => cn("whitespace-nowrap rounded-full px-1.5 py-2 transition-colors hover:bg-muted hover:text-foreground xl:px-3.5", on ? "font-semibold text-primary" : "text-foreground/75");
  return (
    <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 text-sm lg:flex">
      {links.map((n) => n.children ? (
        <DropdownMenu key={n.label}>
          <DropdownMenuTrigger className={cn(item(n.children.some((c) => here(c.href))), "inline-flex items-center gap-0.5")}>{n.label}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5" /></DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {n.children.map((c) => <DropdownMenuItem key={c.href} asChild><Link href={c.href} aria-current={here(c.href) ? "page" : undefined}>{c.label}</Link></DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : <Link key={n.href} href={n.href} aria-current={here(n.href) ? "page" : undefined} className={item(here(n.href))}>{n.label}</Link>)}
    </nav>
  );
}

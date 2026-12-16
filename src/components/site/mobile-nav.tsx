"use client";
import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import type { SiteLink } from "./site-nav";

export function MobileNav({ links, dashboard }: { links: SiteLink[]; dashboard: string | null }) {
  const [open, setOpen] = React.useState(false);
  const signIns: [string, string][] = dashboard ? [[dashboard, "My dashboard"]] : [["/login?as=student", "Student sign in"], ["/login?as=company", "Corporate sign in"], ["/login?as=college", "College sign in"], ["/register?type=STUDENT", "Create an account"]];
  return (
    <div className="ml-auto sm:ml-0 lg:hidden">
      <button onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="icon-btn h-12 w-12">{open ? <X /> : <Menu />}</button>
      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-3xl bg-card p-4 shadow-2xl ring-1 ring-black/5">
          <nav aria-label="Mobile" className="grid gap-1 text-sm">{links.flatMap((l) => l.children?.map((c) => (c.href === l.href ? { href: l.href, label: l.label } : c)) ?? [l]).map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-full px-4 py-2.5 hover:bg-muted">{l.label}</Link>)}</nav>
          <div className="mt-3 grid gap-2 border-t pt-3">
            {signIns.map(([h, l], i) => <Link key={h} href={h} onClick={() => setOpen(false)} className={i === signIns.length - 1 ? "rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground" : "rounded-full border px-4 py-2.5 text-center text-sm font-medium"}>{l}</Link>)}
          </div>
        </div>
      )}
    </div>
  );
}

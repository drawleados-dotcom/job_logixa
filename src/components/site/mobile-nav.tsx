"use client";
import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export function MobileNav({ links, dashboard }: { links: { href: string; label: string }[]; dashboard: string | null }) {
  const [open, setOpen] = React.useState(false);
  const signIns: [string, string][] = dashboard ? [[dashboard, "My dashboard"]] : [["/login?as=student", "Student sign in"], ["/login?as=company", "Employer sign in"], ["/login?as=college", "College sign in"], ["/register", "Create an account"]];
  return (
    <div className="ml-auto sm:ml-0 lg:hidden">
      <button onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="rounded-md p-2 hover:bg-muted">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      {open && (
        <div className="absolute inset-x-0 top-16 max-h-[calc(100vh-4rem)] overflow-y-auto border-b bg-background p-4 shadow-lg">
          <nav aria-label="Mobile" className="grid gap-1 text-sm">{links.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-2 hover:bg-muted">{l.label}</Link>)}</nav>
          <div className="mt-3 grid gap-2 border-t pt-3">{signIns.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-md border px-3 py-2 text-center text-sm font-medium">{l}</Link>)}</div>
        </div>
      )}
    </div>
  );
}

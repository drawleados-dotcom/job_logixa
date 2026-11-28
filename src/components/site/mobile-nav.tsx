"use client";
import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export function MobileNav({ signedIn, dashboard }: { signedIn: boolean; dashboard: string | null }) {
  const [open, setOpen] = React.useState(false);
  const links = [["/jobs", "Find jobs"], ["/jobs?type=INTERNSHIP", "Internships"], ["/jobs?mode=REMOTE", "Remote"], ["/demo", "Demo"]];
  const signIns = signedIn && dashboard ? [[dashboard, "My dashboard"]] : [["/login?as=student", "Student sign in"], ["/login?as=company", "Company sign in"], ["/login?as=college", "College sign in"]];
  return (
    <div className="ml-auto sm:ml-0 md:hidden">
      <button onClick={() => setOpen(!open)} aria-label="Menu" className="rounded-md p-2 hover:bg-muted">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      {open && (
        <div className="absolute inset-x-0 top-16 border-b bg-background p-4 shadow-lg">
          <nav className="grid gap-1 text-sm">{links.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-md px-3 py-2 hover:bg-muted">{l}</Link>)}</nav>
          <div className="mt-3 grid gap-2 border-t pt-3 sm:hidden">{signIns.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-md border px-3 py-2 text-center text-sm font-medium">{l}</Link>)}</div>
        </div>
      )}
    </div>
  );
}

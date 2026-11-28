import Link from "next/link";
import { Building2, GraduationCap, School, LayoutDashboard } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { MobileNav } from "./mobile-nav";

const SIGN_IN = [
  { as: "student", label: "Student sign in", icon: GraduationCap },
  { as: "company", label: "Company sign in", icon: Building2 },
  { as: "college", label: "College sign in", icon: School },
] as const;

export async function SiteHeader() {
  const actor = await getActor();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="container flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2 font-bold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">J</span><span>JOB OS</span></Link>
        <nav className="hidden items-center gap-1 text-sm md:flex">
          <Link href="/jobs" className="rounded-md px-3 py-2 hover:bg-muted">Find jobs</Link>
          <Link href="/jobs?type=INTERNSHIP" className="rounded-md px-3 py-2 hover:bg-muted">Internships</Link>
          <Link href="/jobs?mode=REMOTE" className="rounded-md px-3 py-2 hover:bg-muted">Remote</Link>
          <Link href="/demo" className="rounded-md px-3 py-2 hover:bg-muted">Demo</Link>
        </nav>
        <div className="ml-auto hidden items-center gap-1.5 sm:flex">
          {actor ? (
            <Link href={actor.onboarded || actor.role === "SUPER_ADMIN" ? PORTAL_HOME[actor.role] : "/onboarding"} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">
              <LayoutDashboard className="h-3.5 w-3.5" /> My dashboard
            </Link>
          ) : SIGN_IN.map((b, i) => (
            <Link key={b.as} href={`/login?as=${b.as}`} className={i === 0
              ? "inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              : "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-muted"}>
              <b.icon className="h-3.5 w-3.5" /> {b.label}
            </Link>
          ))}
        </div>
        <MobileNav signedIn={!!actor} dashboard={actor ? PORTAL_HOME[actor.role] : null} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-card">
      <div className="container grid gap-8 py-10 text-sm sm:grid-cols-3">
        <div><div className="font-bold">JOB OS</div><p className="mt-2 text-muted-foreground">Jobs, internships and campus placements on one platform.</p></div>
        <div className="space-y-2"><div className="font-semibold">Candidates</div><Link href="/jobs" className="block text-muted-foreground hover:text-foreground">Browse jobs</Link><Link href="/register?type=STUDENT" className="block text-muted-foreground hover:text-foreground">Create student account</Link></div>
        <div className="space-y-2"><div className="font-semibold">Organizations</div><Link href="/register?type=COMPANY" className="block text-muted-foreground hover:text-foreground">Post jobs as a company</Link><Link href="/register?type=COLLEGE" className="block text-muted-foreground hover:text-foreground">Run placements as a college</Link></div>
      </div>
    </footer>
  );
}

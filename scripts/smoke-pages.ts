/**
 * Smoke-tests every page of every portal against a running server, signed in as the seeded
 * demo accounts (sessions are created directly in the database).
 *
 *   npm run dev            # in another terminal, with the demo seed loaded
 *   npm run smoke          # BASE_URL=http://localhost:3000 by default
 *
 * Fails if any page returns a non-200 status, redirects unexpectedly, or renders an error.
 */
import { db } from "../src/lib/db";
import { createSession } from "../src/lib/auth/service";
import { SESSION_COOKIE } from "../src/lib/auth/cookie";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

async function sessionFor(email: string) {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return createSession(u.id, { userAgent: "smoke-pages" });
}

async function fetchWithRetry(url: string, init: RequestInit) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, init);
      return { res, body: res.status === 200 ? await res.text() : "" };
    } catch (e) {
      // `next dev` occasionally restarts itself while compiling many routes; wait and retry.
      if (attempt >= 5) throw e;
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

async function check(path: string, token: string | null, failures: string[]) {
  const { res, body } = await fetchWithRetry(BASE + path, { redirect: "manual", headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {} });
  const broken = /Application error|Internal Server Error|__next_error__|"digest":"/.test(body);
  const ok = res.status === 200 && !broken;
  console.log(`${ok ? "ok  " : "FAIL"} ${res.status} ${path}${res.status >= 300 && res.status < 400 ? ` → ${res.headers.get("location")}` : ""}${broken ? " (error rendered)" : ""}`);
  if (!ok) failures.push(`${res.status} ${path}`);
}

async function main() {
  const failures: string[] = [];
  const nimbus = await db.organization.findFirstOrThrow({ where: { slug: "nimbus-labs" } });
  const atu = await db.organization.findFirstOrThrow({ where: { slug: "anna-tech-university" } });
  const job = await db.job.findFirstOrThrow({ where: { orgId: nimbus.id, status: "PUBLISHED", driveId: null } });
  const app = await db.application.findFirstOrThrow({ where: { job: { orgId: nimbus.id } } });
  const priya = await db.user.findUniqueOrThrow({ where: { email: "priya@student.dev" }, include: { studentProfile: true } });
  const priyaApp = await db.application.findFirstOrThrow({ where: { studentId: priya.studentProfile!.id } });
  const divya = await db.user.findUniqueOrThrow({ where: { email: "divya@student.dev" }, include: { studentProfile: true } });
  const drive = await db.placementDrive.findFirstOrThrow({ where: { collegeId: atu.id } });
  const event = await db.event.findFirst({ where: { orgId: atu.id } });
  const pub = await db.job.findFirstOrThrow({ where: { status: "PUBLISHED", collegeRestriction: "OPEN_TO_ALL", driveId: null, org: { status: "VERIFIED" } } });

  const portals: Record<string, { email: string | null; paths: string[] }> = {
    public: { email: null, paths: ["/", "/jobs", `/jobs/${pub.id}`, "/login", "/register", "/forgot-password", "/demo", ...(priya.studentProfile!.portfolioSlug ? [`/p/${priya.studentProfile!.portfolioSlug}`] : [])] },
    student: {
      email: "priya@student.dev",
      paths: ["/student", "/student/jobs", `/student/applications`, `/student/applications/${priyaApp.id}`, "/student/interviews", "/student/offers", "/student/drives", "/student/internships", "/student/events", "/student/profile", "/student/resumes", "/student/portfolio", "/student/settings", "/student/support"],
    },
    studentDrive: { email: "divya@student.dev", paths: [`/student/drives/${drive.id}`, `/student/jobs/${job.id}`] },
    company: {
      email: "hr@nimbus.dev",
      paths: ["/company", "/company/jobs", "/company/jobs/new", `/company/jobs/${job.id}`, `/company/jobs/${job.id}/edit`, `/company/jobs/${job.id}/analytics`, "/company/candidates", "/company/candidates?view=table", `/company/candidates/${app.id}`, "/company/interviews", "/company/offers", "/company/drives", "/company/internships", "/company/events", "/company/analytics", "/company/profile", "/company/team", "/company/settings", "/company/support"],
    },
    college: {
      email: "placements@atu.dev",
      paths: ["/college", "/college/students", `/college/students/${divya.studentProfile!.id}`, "/college/departments", "/college/drives", `/college/drives/${drive.id}`, "/college/internships", "/college/partnerships", "/college/events", ...(event ? [`/college/events/${event.id}`] : []), "/college/analytics", "/college/profile", "/college/team", "/college/settings", "/college/support"],
    },
    admin: {
      email: process.env.SMOKE_ADMIN_EMAIL ?? "admin@logixa.dev",
      paths: ["/admin", "/admin/organizations", `/admin/organizations/${nimbus.id}`, "/admin/users", "/admin/students", "/admin/recruiters", "/admin/jobs", "/admin/applications", "/admin/internships", "/admin/partnerships", "/admin/subscriptions", "/admin/tickets", "/admin/analytics", "/admin/audit", "/admin/emails", "/admin/settings"],
    },
  };
  for (const [name, p] of Object.entries(portals)) {
    console.log(`\n── ${name}${p.email ? ` (${p.email})` : ""}`);
    const token = p.email ? await sessionFor(p.email) : null;
    for (const path of p.paths) await check(path, token, failures);
  }
  await db.session.deleteMany({ where: { userAgent: "smoke-pages" } });
  console.log(failures.length ? `\n${failures.length} page(s) failed:\n  ${failures.join("\n  ")}` : "\nAll pages OK");
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

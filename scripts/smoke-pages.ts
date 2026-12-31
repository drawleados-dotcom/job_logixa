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

/** `expectRedirect`: the page must redirect to a URL containing this string (access control checks). */
async function check(path: string, token: string | null, failures: string[], expectRedirect?: string) {
  const { res, body } = await fetchWithRetry(BASE + path, { redirect: "manual", headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {} });
  if (expectRedirect) {
    // HTTP redirect, or the streamed redirect Next.js emits inside a loading (Suspense) boundary
    const meta = body.match(/__next-page-redirect"[^>]*url=([^"]+)"/)?.[1] ?? "";
    const loc = res.headers.get("location") ?? meta;
    const ok = (res.status >= 300 && res.status < 400 && loc.includes(expectRedirect)) || (res.status === 200 && meta.replace(/&amp;/g, "&").includes(expectRedirect));
    console.log(`${ok ? "ok  " : "FAIL"} ${res.status} ${path} → ${loc || "(no redirect)"} (expected redirect)`);
    if (!ok) failures.push(`${res.status} ${path} (expected redirect to ${expectRedirect})`);
    return;
  }
  // A render error streamed after the page started shows up only in the escaped RSC payload as
  // \"digest\":\"<number>\" (healthy pages carry \"digest\":\"$undefined\", which must not match).
  const broken = /Application error|Internal Server Error|__next_error__|"digest":"|\\"digest\\":\\"\d/.test(body);
  const ok = res.status === 200 && !broken;
  console.log(`${ok ? "ok  " : "FAIL"} ${res.status} ${path}${res.status >= 300 && res.status < 400 ? ` → ${res.headers.get("location")}` : ""}${broken ? " (error rendered)" : ""}`);
  if (!ok) failures.push(`${res.status} ${path}`);
}

async function main() {
  const failures: string[] = [];
  const nimbus = await db.organization.findFirstOrThrow({ where: { slug: "nimbus-labs" } });
  const atu = await db.organization.findFirstOrThrow({ where: { slug: "anna-tech-university" } });
  const internship = await db.job.findFirstOrThrow({ where: { employmentType: "INTERNSHIP", status: "PUBLISHED", driveId: null } });
  const job = await db.job.findFirstOrThrow({ where: { orgId: nimbus.id, status: "PUBLISHED", driveId: null } });
  const app = await db.application.findFirstOrThrow({ where: { job: { orgId: nimbus.id } } });
  const priya = await db.user.findUniqueOrThrow({ where: { email: "priya@student.dev" }, include: { studentProfile: true } });
  const priyaApp = await db.application.findFirstOrThrow({ where: { studentId: priya.studentProfile!.id } });
  const divya = await db.user.findUniqueOrThrow({ where: { email: "divya@student.dev" }, include: { studentProfile: true } });
  const drive = await db.placementDrive.findFirstOrThrow({ where: { collegeId: atu.id } });
  const event = await db.event.findFirst({ where: { orgId: atu.id } });
  const pub = await db.job.findFirstOrThrow({ where: { status: "PUBLISHED", collegeRestriction: "OPEN_TO_ALL", driveId: null, org: { status: "VERIFIED" } } });
  const pendingJob = await db.job.findFirst({ where: { status: "PENDING_APPROVAL" } });

  const portals: Record<string, { email: string | null; paths: string[] }> = {
    public: { email: null, paths: ["/", "/privacy", "/terms", "/refund-policy", "/contact", "/login", "/login?as=company", "/login?as=college", "/register", "/register?type=COMPANY", "/register?type=COLLEGE", "/forgot-password", "/demo", ...(priya.studentProfile!.portfolioSlug ? [`/p/${priya.studentProfile!.portfolioSlug}`, `/portfolio/${priya.studentProfile!.portfolioSlug}`] : [])] },
    student: {
      email: "priya@student.dev",
      paths: ["/student", "/student/jobs", `/student/applications`, "/student/applications?stage=ACTIVE", "/student/applications?stage=OFFERS&q=eng&location=Remote&type=INTERNSHIP", `/student/applications/${priyaApp.id}`, "/student/career-health", "/student/career-health?skills=all", "/student/saved-jobs", "/student/saved-jobs?kind=internships&q=eng&location=Remote&type=INTERNSHIP", "/student/interviews", "/student/offers", "/student/drives", "/student/internships", "/student/internships?q=intern&mode=ONSITE", `/student/internships/${internship.id}`, "/student/events", "/student/profile", "/student/resumes", "/student/resumes/ats", "/student/resumes/new", "/student/resumes/improve", "/student/portfolio", "/student/portfolio/new", "/student/settings", "/student/support", "/student/jobs?eligibleOnly=1&closingWithin=30", "/student/jobs?view=all&sort=match", "/student/jobs?view=recommended&sort=salary&type=FULL_TIME", "/account/security"],
    },
    studentDrive: { email: "divya@student.dev", paths: [`/student/drives/${drive.id}`, `/student/jobs/${job.id}`] },
    studentOffer: { email: "ananya@student.dev", paths: ["/student", "/student/jobs", "/student/drives", "/student/offers", "/student/profile"] },
    studentPending: { email: "pending@student.dev", paths: ["/student", "/student/jobs", "/student/drives", "/student/settings"] },
    company: {
      email: "hr@nimbus.dev",
      paths: ["/company", "/company/bottlenecks?range=1m", "/company/bottlenecks/screening?range=1m", "/company/talent?joined=1&degree=B.E.&graduationYear=2026&availability=IMMEDIATE&skill=React", "/company/jobs", "/company/jobs/new", `/company/jobs/${job.id}`, `/company/jobs/${job.id}/edit`, `/company/jobs/${job.id}/analytics`, "/company/candidates", "/company/candidates?view=list", "/company/candidates?skill=React", `/company/candidates/${app.id}`, `/company/candidates/${app.id}?tab=history`, "/company/bottlenecks", ...["screening", "interview", "assessment", "approval", "communication"].map((k) => `/company/bottlenecks/${k}`), "/company/tasks", "/company/tasks?when=overdue", "/company/talent", "/company/talent?saved=1", `/company/talent/${priya.studentProfile!.id}`, "/company/interviews", "/company/interviews?when=week", "/company/interviews?when=feedback", "/company/interviews?when=completed", "/company/interviews?when=all", "/company/jobs?status=CLOSING_SOON&q=eng", "/company/drives?tab=colleges", "/company/offers", "/company/drives", "/company/events", "/company/analytics", "/company/analytics/health", "/company/analytics/health?range=all", "/company/profile", "/company/team", "/company/settings", "/company/support", "/company/templates?tab=offers", `/company/jobs/${job.id}/preview`],
    },
    college: {
      email: "placements@atu.dev",
      paths: ["/college", "/college/students", `/college/students/${divya.studentProfile!.id}`, "/college/departments", "/college/drives", `/college/drives/${drive.id}`, "/college/internships", "/college/partnerships", "/college/events", ...(event ? [`/college/events/${event.id}`] : []), "/college/analytics", "/college/profile", "/college/team", "/college/settings", "/college/support", "/college/placements", "/college/placements?status=unverified", "/college/announcements", "/college/policy", "/college/students?academics=verified&minCgpa=7"],
    },
    admin: {
      email: process.env.SMOKE_ADMIN_EMAIL ?? "admin@logixa.dev",
      paths: ["/admin", "/admin/companies", `/admin/companies/${nimbus.id}`, "/admin/colleges", `/admin/colleges/${atu.id}`, "/admin/organizations?status=PENDING", "/admin/users", "/admin/students", "/admin/recruiters", "/admin/jobs", "/admin/applications", "/admin/internships", "/admin/partnerships", "/admin/subscriptions", "/admin/tickets", "/admin/analytics", "/admin/audit", "/admin/emails", "/admin/settings",
        "/admin/approvals", "/admin/alerts", "/admin/suggestions", "/admin/ai", "/admin/ai/features", ...["matching", "readiness", "bottlenecks", "resume"].map((f) => `/admin/ai/features/${f}`), "/admin/billing", "/admin/communications", "/admin/communications/announcements", "/admin/communications/notices", ...["job", "verified", "drive"].map((n) => `/admin/communications/notices/${n}`), "/admin/support", "/admin/security", "/admin/institutions",
        "/admin/companies/all", "/admin/companies/all?view=flagged", "/admin/colleges/all?status=PENDING", "/admin/students/all", ...["verified", "awaiting", "flagged", "duplicates", "open"].map((v) => `/admin/students/all?view=${v}`), "/admin/students/all?q=priya&skill=react&batch=2026",
        "/admin/jobs/all", "/admin/jobs/all?view=expired", "/admin/jobs/all?view=quality", "/admin/drives", "/admin/drives?view=week", "/admin/drives?view=conflicts",
        "/admin/applications/all", "/admin/applications/all?view=delayed", "/admin/applications/all?view=mismatch", "/admin/offers", "/admin/offers?check=unverified",
        "/admin/subscriptions?type=COMPANY&paid=1", "/admin/subscriptions?due=1", "/admin/tickets?overdue=1", "/admin/tickets?escalated=1", "/admin/tickets?category=GENERAL&role=STUDENT&priority=HIGH", "/admin/emails?status=FAILED", "/admin/audit?view=decisions", "/admin/audit?view=admins&action=user.login",
        "/admin/analytics/students", `/admin/analytics/students?days=90&college=${atu.id}&batch=2026`, "/admin/analytics/employers", "/admin/analytics/colleges", "/admin/analytics/funnel", "/admin/analytics/report", `/admin/analytics/report?days=90&college=${atu.id}&batch=2026`, "/admin/content/landing", "/admin/content/library", "/admin/content/library?audience=STUDENT", "/site-preview", "/admin/settings/platform", "/admin/settings/account",
        "/admin/content", "/admin/messages", "/admin/reports", "/admin/permissions", "/admin/admins", ...(pendingJob ? [`/admin/jobs/${pendingJob.id}`] : []), "/admin/jobs/all?status=PENDING_APPROVAL"],
    },
    platformAdmin: { email: "ops@logixa.dev", paths: ["/admin", "/admin/companies", "/admin/colleges", "/admin/jobs", "/admin/content", "/admin/messages", "/admin/reports", "/admin/permissions", "/admin/settings", "/admin/students", "/admin/applications", "/admin/approvals", "/admin/ai", "/admin/analytics", "/admin/communications", "/admin/support", "/admin/security", "/admin/content/landing", "/admin/alerts", "/admin/suggestions"] },
  };
  // Redirects. Access control: Platform Admins are redirected away from Super-Admin-only pages;
  // students can't open other portals.
  const deny: { email: string; path: string; to: string }[] = [
    { email: "priya@student.dev", path: "/student/profile?tab=preferences", to: "/student/profile#preferences" },
    { email: "priya@student.dev", path: "/student/preferences", to: "/student/profile#preferences" },
    { email: "priya@student.dev", path: `/student/inbox/${priyaApp.id}`, to: `/student/applications/${priyaApp.id}#messages` },
    { email: "priya@student.dev", path: "/student/inbox", to: "/student/applications" },
    { email: "priya@student.dev", path: "/student/profile?tab=certifications", to: "/student/profile#experience" },
    { email: "ops@logixa.dev", path: "/admin/subscriptions", to: "/admin?denied=1" },
    { email: "ops@logixa.dev", path: "/admin/billing", to: "/admin?denied=1" },
    { email: "ops@logixa.dev", path: "/admin/admins", to: "/admin?denied=1" },
    { email: "priya@student.dev", path: "/site-preview", to: "/student" },
    // Links in notifications sent before the lists moved
    { email: "admin@logixa.dev", path: "/admin/companies?status=PENDING", to: "/admin/companies/all?status=PENDING" },
    { email: "admin@logixa.dev", path: "/admin/jobs?status=PENDING_APPROVAL", to: "/admin/jobs/all?status=PENDING_APPROVAL" },
    { email: "admin@logixa.dev", path: `/admin/organizations/${nimbus.id}`, to: `/admin/companies/${nimbus.id}` },
    { email: "admin@logixa.dev", path: `/admin/companies/${atu.id}`, to: `/admin/colleges/${atu.id}` },
    { email: "priya@student.dev", path: "/admin", to: "/student" },
    { email: "priya@student.dev", path: "/company", to: "/student" },
    { email: "hr@nimbus.dev", path: "/company/offers/templates", to: "/company/templates?tab=offers" },
    { email: "hr@nimbus.dev", path: "/college", to: "/company" },
  ];
  for (const [name, p] of Object.entries(portals)) {
    console.log(`\n── ${name}${p.email ? ` (${p.email})` : ""}`);
    const token = p.email ? await sessionFor(p.email) : null;
    for (const path of p.paths) await check(path, token, failures);
  }
  // Anyone can change a filter in the address: a value the filter doesn't have is ignored, never an error.
  console.log("\n── filter values that don't exist");
  const all = (names: string[]) => names.map((n) => `${n}=XYZ`).join("&");
  const unknown: Record<string, string[]> = {
    company: [
      ...["status", "type", "page"].map((n) => `/company/jobs?${n}=XYZ`), ...["stage", "source", "minRating", "applied", "view", "jobId", "driveId", "page"].map((n) => `/company/candidates?${n}=XYZ`),
      "/company/candidates?stage=custom:XYZ", "/company/candidates?stage=NEW&stage=SCREENING", "/company/candidates?q=a&q=b", "/company/offers?status=XYZ", "/company/jobs?page=1e30",
      `/company/interviews?${all(["when", "mine", "day", "month"])}`, `/company/tasks?${all(["status", "priority", "when"])}`, `/company/talent?${all(["graduationYear", "availability", "saved", "joined", "page"])}`,
      `/company/drives?${all(["tab", "partner"])}`, `/company/templates?${all(["tab"])}`, `/company/analytics?${all(["from", "to", "jobId", "range"])}`, "/company/analytics?from=2026-12-20&to=2026-12-01", "/company/bottlenecks?range=XYZ", "/company/bottlenecks/screening?range=XYZ",
    ],
    college: [`/college/students?${all(["link", "placement", "year", "maxBacklogs"])}`, "/college/placements?year=XYZ", "/college/placements?year=1e30"],
    student: [`/student/jobs?${all(["type", "mode", "view", "sort", "salaryMin", "page"])}`, "/student/jobs?salaryMin=1e30&page=1e30", `/student/internships?${all(["view", "mode", "stipendMin"])}`, `/student/applications?${all(["stage", "type"])}`, "/student/saved-jobs?kind=XYZ"],
    admin: [
      ...["type", "moderation", "status", "view"].map((n) => `/admin/jobs/all?${n}=XYZ`), ...["status", "category", "priority", "role"].map((n) => `/admin/tickets?${n}=XYZ`), `/admin/offers?${all(["status", "check"])}`,
      `/admin/users?${all(["role", "status"])}`, `/admin/emails?${all(["status", "channel"])}`, `/admin/drives?${all(["status", "view"])}`, `/admin/students/all?${all(["placement", "batch", "view"])}`, "/admin/applications/all?stage=XYZ",
      "/admin/subscriptions?type=XYZ&status=XYZ", "/admin/subscriptions?type=STUDENT&status=XYZ", "/admin/recruiters?type=XYZ", "/admin/companies/all?status=XYZ", "/admin/organizations?type=XYZ&status=XYZ", "/admin/messages?status=XYZ",
      "/admin/institutions?status=XYZ&kind=XYZ", "/admin/audit?view=XYZ&page=XYZ", "/admin/plans/requests?for=XYZ&view=XYZ", "/admin/content/library?audience=XYZ",
    ],
  };
  for (const [name, paths] of Object.entries(unknown)) {
    const token = await sessionFor(portals[name]!.email!);
    for (const path of paths) await check(path, token, failures);
  }
  console.log("\n── access control");
  for (const d of deny) await check(d.path, await sessionFor(d.email), failures, d.to);
  // Signed out: /admin is the administrators' sign-in; other admin pages lead there.
  await check("/admin", null, failures);
  await check("/admin/jobs", null, failures, "/admin?next=%2Fadmin%2Fjobs");
  // A menu click renders only the page, not the portal's layout: the page itself must turn away an ended session and another account.
  console.log("\n── menu clicks without access");
  const companyToken = await sessionFor("hr@nimbus.dev"), studentToken = await sessionFor("priya@student.dev");
  for (const portal of ["student", "company", "college", "admin"] as const) {
    for (const path of portals[portal]!.paths.filter((p) => p.startsWith(`/${portal}/`))) {
      for (const [who, token] of [["ended session", "ended"], ["other account", portal === "student" ? companyToken : studentToken]] as const) {
        const tree = ["", { children: [portal, { children: ["from", { children: ["__PAGE__", {}] }] }] }, null, null, true];
        const url = new URL(BASE + path);
        url.searchParams.set("_rsc", "smoke");
        const res = await fetch(url, { redirect: "manual", headers: { RSC: "1", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(tree)), cookie: `${SESSION_COOKIE}=${token}` } });
        const ok = (await res.text()).includes("NEXT_REDIRECT") || res.headers.has("location");
        if (!ok) { console.log(`FAIL ${res.status} ${path} (${who}: not turned away)`); failures.push(`${path} (${who})`); }
      }
    }
  }
  // Exports return files
  const adminToken = await sessionFor("admin@logixa.dev");
  for (const url of ["/api/export/admin?report=placements&format=xlsx", "/api/export/admin?report=users", "/api/health"]) {
    const r = await fetch(BASE + url, { headers: { cookie: `${SESSION_COOKIE}=${adminToken}` } });
    const ok = r.status === 200;
    console.log(`${ok ? "ok  " : "FAIL"} ${r.status} ${url} (${r.headers.get("content-type")})`);
    if (!ok) failures.push(`${r.status} ${url}`);
  }
  await db.session.deleteMany({ where: { userAgent: "smoke-pages" } });
  console.log(failures.length ? `\n${failures.length} page(s) failed:\n  ${failures.join("\n  ")}` : "\nAll pages OK");
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

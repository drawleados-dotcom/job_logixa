# JOB OS — Unified Career, Recruitment & Placement Operating System

A multi-tenant SaaS with five connected portals — **Student, Company, College, Super Admin** (plus recruiter / placement-officer roles inside company and college teams) — sharing one PostgreSQL database and one service layer.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS + shadcn-style Radix components · Prisma 6 + PostgreSQL · React Hook Form + Zod · Recharts · dnd-kit · Zustand · pdf-lib · Vitest. Auth/storage/email each have a built-in provider and a pluggable external one (Supabase Auth, Supabase Storage, SMTP).

---

## Quick start (local, no Docker needed)

```bash
npm install                 # npm 11 may ask you to approve install scripts:
npm install-scripts approve @prisma/client @prisma/engines prisma esbuild @embedded-postgres/darwin-arm64 && npm rebuild
cp .env.example .env        # then set APP_SECRET (openssl rand -hex 32) and CRON_SECRET

npm run db:start            # terminal 1: real PostgreSQL via embedded-postgres on :54329 (creates jobos + jobos_test)
npx prisma migrate deploy   # terminal 2: apply migrations
npm run db:seed             # demo data (refuses to run on a non-empty DB unless SEED_FORCE=1)
npm run dev                 # http://localhost:3000
```

Already have PostgreSQL? Skip `db:start` and point `DATABASE_URL` / `TEST_DATABASE_URL` at it.
(`embedded-postgres` ships a native binary per platform; on Linux/Windows install the matching `@embedded-postgres/*` package or use your own Postgres.)

### Public job board

Anyone can browse **http://localhost:3000** (home + search), **/jobs** (filters) and **/jobs/[id]** without an account. Only published, open-to-all jobs from verified companies are shown, and only public company fields. **Apply** sends signed-out visitors to `/login?as=student`, where *Continue as demo student* (Rahul Verma) signs in with one click and returns to the same job with the application form open. The header has small **Student / Company / College sign in** buttons.

### Demo accounts (password `Password123`)

With `DEMO_LOGIN_ENABLED=true` (already set in the local `.env`), open **http://localhost:3000/demo** for one-click login to every account below, or use the quick buttons on `/login`. Keep it `false` on any deployment with real data — it is restricted to these seeded emails.


| Role | Email | What to look at |
|---|---|---|
| Super Admin | `admin@jobos.dev` | Verification queue, audit log, email outbox |
| Company owner | `hr@nimbus.dev` | ATS Kanban, candidate Priya (hired), Meera (interview) |
| Recruiter / Interviewer | `recruiter@nimbus.dev` / `interviewer@nimbus.dev` | Role-limited team members |
| Company owner | `talent@orbit.dev` | Campus drive role, offer awaiting Ananya |
| Company (unverified) | `hello@pendingrobotics.dev` | Can draft but not publish jobs |
| College TPO | `placements@atu.dev` | Drives, students, partnerships, events, analytics |
| Students | `priya@`, `meera@`, `ananya@`, `rahul@`, `divya@`, `sam@`, `pending@student.dev` | Various stages of every workflow |

### Super Admin provisioning
Super Admins cannot self-register. Create one with:
```bash
SUPER_ADMIN_PASSWORD='S3cure-pass' npm run admin:create -- --email ops@yourco.com --name "Ops Admin"
```

### Email in development
With `SMTP_HOST` empty, every email (verification, reset, invites, notifications) is stored in the `EmailOutbox` table with status `LOGGED` and is visible to Super Admin at **System → Email Outbox**. Registration/forgot-password/invite screens also show the link directly in development, so the flows work end-to-end without a mail server.

---

## Tests

```bash
npm test     # requires the DB from `npm run db:start` (uses TEST_DATABASE_URL; tables are truncated)
```

26 tests in `tests/` run against a **real PostgreSQL** database through the service layer (the same code the UI calls). The test setup refuses to run unless the DB name contains `test`.

| # | Required scenario | Test |
|---|---|---|
| 1–3 | Student / company / college registration, email verification, login, password reset | `auth.test.ts` |
| 4–10 | Job publish → marketplace → apply (validation, eligibility, duplicate guard) → CRM → stage changes w/ history & permission rules → student view → interview + feedback → offer → accept → hire | `recruitment.test.ts` |
| 11 | College CSV import with per-row errors + invite activation | `college.test.ts` |
| 12 | Placement drive: eligibility, company acceptance, registration, apply, hire, college analytics | `college.test.ts` |
| 13 | Internship: share → apply → hire → college approval → mentor updates → completion certificate → portfolio | `college.test.ts` |
| 14 | Cross-tenant isolation (companies, colleges, students), consent gating, suspension, signed-URL tampering | `security.test.ts` |
| 15 | Dashboard/funnel numbers equal direct DB counts | `security.test.ts` |
| + | Events (capacity, attendance, certificates) and interview-reminder cron | `events.test.ts` |

`npm run build` (includes type-check) and `npx next lint` both pass with zero warnings.

---

## Architecture

```
src/
  lib/
    services/      ← all business logic + server-side authorization (tenant checks in every query)
    auth/          ← sessions, local + Supabase adapters, guards (requireStudent / requireOrg / requireAdmin)
    storage/       ← private file storage: local disk (HMAC-signed expiring URLs) or Supabase Storage
    email/ notify.ts audit.ts rate-limit.ts pdf.ts validation/ (Zod, shared with forms)
  server/actions/  ← thin "use server" wrappers: getActor() → service → revalidate
  app/             ← student/ company/ college/ admin/ portals, (auth)/, onboarding, p/[slug], api/
  components/      ← ui/ (design system), app/ (shell, charts, tables), forms/
prisma/            ← schema (≈50 models), migrations (incl. partial unique index), seed
tests/             ← Vitest suites against real Postgres
```

**Security model**
- Every service call re-derives the actor from the session and checks role, org membership, org status and ownership; queries are always scoped (`where: { job: { orgId } }` etc.), so a foreign ID returns *Not found*. Middleware only does a cheap cookie presence check.
- Org suspension blocks all members and pauses live jobs; user suspension revokes sessions.
- One active application per student per job is enforced by a **partial unique index**; stage changes use optimistic concurrency (`UPDATE … WHERE stage = expected`) inside transactions and always write `ApplicationStageHistory`.
- Files are private. URLs are minted only after authorization, expire (10 min for documents), and uploads are validated by extension, size *and* magic bytes.
- Consent: colleges see a student's resumes/portfolio/applications only if the student enabled sharing; employers see a candidate's profile only through an application. Public portfolios are opt-in and never show email/phone.
- bcrypt (cost 12), hashed session & reset tokens (single-use, expiring), no account enumeration on reset, rate limiting on login/register/reset, audit log for admin & security events.

---

## Configuration

See `.env.example` for every variable. External services are **optional**; nothing pretends to be connected when it isn't:

| Integration | Env vars | Status |
|---|---|---|
| PostgreSQL | `DATABASE_URL` | Required. Tested. |
| Built-in auth (default) | `AUTH_PROVIDER=local` | Tested. |
| Supabase Auth | `AUTH_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; set Supabase redirect URL to `${APP_URL}/auth/callback` | Adapter implemented, **not tested** (no project available). |
| Local file storage (default) | `STORAGE_PROVIDER=local`, `STORAGE_DIR` | Tested. Use a persistent volume. |
| Supabase Storage | `STORAGE_PROVIDER=supabase`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (create it as **private**) | Adapter implemented, **not tested**. |
| SMTP email | `SMTP_HOST/PORT/USER/PASS/SECURE`, `EMAIL_FROM` | Implemented via nodemailer, **not tested** against a real server; failures are recorded in the outbox, never swallowed. |
| Interview reminders | `CRON_SECRET`; schedule `POST /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET` every ~15 min | Tested (service). Needs an external scheduler. |
| Payments | — | **Not integrated.** Subscriptions (plan/seats/status) are managed manually by Super Admin; seat limits are enforced on team invites. |

---

## Deployment

**Docker Compose** (Postgres + app):
```bash
cp .env.example .env    # set APP_SECRET, CRON_SECRET, APP_URL, SMTP_* …
docker compose up --build -d
docker compose run --rm seed     # optional demo data
```
The image runs `prisma migrate deploy` on start, serves on `:3000`, has a healthcheck on `/api/health`, and stores uploads in the `uploads` volume.

**Any Node host / PaaS:** `npm ci && npx prisma migrate deploy && npm run build && npm start` (or run `.next/standalone/server.js`). Use managed Postgres (e.g. Supabase), and either Supabase Storage or a persistent disk for uploads. For more than one instance, replace the in-memory rate limiter (`src/lib/rate-limit.ts`) with Redis.

---

## Status — what is and isn't done

**Implemented & verified**
- All five portals; every sidebar item opens a working, database-backed page (all 75 pages return 200 with seeded data in dev and production builds; role redirects and 401/403s verified).
- Workflows A (job → hire), B (placement drive) and C (internship) end-to-end in the service layer, covered by automated tests.
- Student: profile sections, resumes (upload PDF/DOCX, view, download, delete, versions, default, PDF builder), portfolio + public URL, job search with all filters, apply with screening questions, Kanban/table tracker, withdraw, interviews (confirm), offers (download/accept/decline), drives, internships, events, certificates.
- Company: onboarding/verification docs, job CRUD + publish/pause/close/duplicate/drafts, eligibility & college restrictions, drag-and-drop ATS + table w/ bulk moves, candidate page (resume preview, notes, rating, tags, assignment, timeline, communications), interviews (schedule/reschedule/cancel/no-show/feedback), offers (letter upload/send/withdraw/hire), per-job & company analytics with date filters and CSV, team invites & roles.
- College: departments/courses/heads/academic years, students (manual, CSV/XLSX import, invites, verification, eligibility), drives (invite companies, schedule, registrations, shortlists, offers), internships (discover/share/approve/track/complete/certificate, manual records), partnership CRM pipeline with MoU uploads, events (speakers, companies, registrations, attendance, materials, certificates), placement analytics + CSV.
- Super Admin: org approve/reject/suspend/reactivate, users/students/recruiters, job moderation, application/internship/partnership monitoring, subscriptions, tickets, platform analytics, audit logs, email outbox, system settings.

**Not verified / limitations — please read**
- **No browser-driven E2E tests.** Pages were verified by rendering them with real sessions (HTTP 200, real data) and the business logic is covered by service-level tests, but form submissions, drag-and-drop and dialogs were not clicked through in a real browser. Adding Playwright is the recommended next step.
- Supabase Auth/Storage adapters and SMTP delivery are untested (no credentials). In `AUTH_PROVIDER=supabase` mode, team invites and college-created student accounts still set a local password and therefore **don't work yet** — use local auth for those flows.
- Docker/compose files were written but **not built** in this environment (Docker unavailable).
- Notifications are in-app (polled every 60 s) and email; there is no websocket push. Dashboards reflect changes on the next navigation/refresh.
- Rate limiting is per-process memory. No payments integration. Mobile layouts use responsive classes and a mobile drawer but weren't checked on devices.

This is a solid, tested foundation — **not** yet a production-certified deployment. Before going live: run Playwright E2E, test the Supabase/SMTP integrations with real credentials, load-test, and complete a security review.

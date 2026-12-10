# Logixa — Campus Recruitment, Employment & Career-Readiness Platform

Logixa connects **students, colleges and employers** on one platform: a public website, a Student portal, an Employer portal, a College portal and an Admin portal (Super Admin + Platform Admin), all sharing one MongoDB database and one service layer.

This release implements the **P0 scope** of *Portal Requirements doc 2*: Employer portal foundation, Student portal, College/Campus portal, and Administration & Recruitment completion. Training & Live Projects (P1) and Commercial & Advanced Analytics (P2) are not included.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS + Radix UI · Prisma 6 + **MongoDB** (replica set) · React Hook Form + Zod · Recharts · dnd-kit · pdf-lib · ExcelJS · Vitest. Email (SMTP), SMS (Twilio / webhook), storage (local / Supabase) and malware scanning (ClamAV) are pluggable; each works in development without any external service.

---

## Quick start (Windows, macOS, Linux — no Docker needed)

```bash
npm install
cp .env.example .env          # set APP_SECRET (openssl rand -hex 32) and CRON_SECRET; DEMO_LOGIN_ENABLED=true for demos

npm run db:start              # terminal 1: local MongoDB replica set on 127.0.0.1:27018 (data in .dev-db-mongo/)
npm run db:push               # terminal 2: create collections + indexes (incl. partial unique indexes)
npm run db:seed               # demo data (refuses on a non-empty DB unless SEED_FORCE=1)
npm run dev                   # http://localhost:3000
```

`db:start` uses a `mongod` already installed on the machine (PATH, `MONGOMS_SYSTEM_BINARY`, `C:\Program Files\MongoDB\Server\*`, Homebrew) and downloads one otherwise. It never touches a MongoDB service you already run on port 27017. Prisma requires a **replica set** (it uses transactions), so a plain standalone `mongod` will not work — for production use MongoDB Atlas or the `mongo` service in `docker-compose.yml`.

### Demo accounts (password `Password123`)

With `DEMO_LOGIN_ENABLED=true`, open **/demo** for one-click login.

| Role | Email | What to look at |
|---|---|---|
| Super Admin | `admin@logixa.dev` | System settings & master data, platform admins, subscriptions, overrides |
| Platform Admin | `ops@logixa.dev` | Job approval queue, org verification, content, contact messages — no settings/billing |
| Employer owner | `hr@nimbus.dev` | Dashboard, ATS, offer templates, Priya (joined), Meera (interview) |
| Recruiter / Interviewer | `recruiter@nimbus.dev` / `interviewer@nimbus.dev` | Role-limited team members |
| Employer owner | `talent@orbit.dev` | Campus drive role, Ananya's offer with a clarification thread |
| Employer (unverified) | `hello@pendingrobotics.dev` | Can draft but not publish |
| College TPO | `placements@atu.dev` | Offers & joining, placement verification, policy, announcements |
| Students | `priya@` (joined, verified placement), `ananya@` (offer + Q&A), `meera@`, `rahul@`, `divya@`, `sam@` (no college), `pending@student.dev` (mobile unverified, link pending) | Every stage of every workflow |

Mobile OTP codes and email links are written to **Admin → Email & SMS outbox** (and shown on screen in development) until SMTP / an SMS gateway is configured.

---

## P0 requirements coverage

| Requirement (doc section) | Where |
|---|---|
| **Public website (4)** — home (hero, benefits, entry points, how it works, live metrics, testimonials, CTAs), jobs & internships with filters (type, skills, location, eligible degree, stipend, salary, deadline), About, For Students/Colleges/Employers, FAQs, Contact, Privacy, Terms, Help Center | `src/app/(site)` |
| **Student registration (5.1)** — name, email (verified), mobile (OTP), password, college search & select (or "not listed"), degree / branch dropdowns, graduation year (incl. next 4 years), roll number, address, terms; workflow register → verify email → verify mobile → complete profile → college verification | `(auth)/register`, `onboarding`, `lib/auth/phone.ts` |
| **Student dashboard & profile (5.2–5.3)** — completion %, recommended jobs/internships, applications & interviews, announcements, certifications & achievements; skills with proficiency, tools, LeetCode/Codeforces profiles, documents (transcripts, certificates, mark sheets, ID), availability, resume versions & PDF preview, visibility settings | `src/app/student` |
| **Applications (5.4)** — search, save, saved searches, apply, track; lifecycle Applied → Under review → Shortlisted → Assessment/Interview → Selected/Offered / Rejected, withdraw, accept/decline, joining; duplicate & eligibility & deadline rules; history without recruiter notes | `services/applications.ts`, `services/jobs.ts` |
| **Employer onboarding (6.1)** — registered name, website, business email, industry, size, HQ, registration ID, HR contact + designation, logo, description, authorized-representative declaration, verification documents, pending verification | `company/profile`, `services/org.ts` |
| **Employer dashboard (6.2)** — active/draft/expired jobs, applications (total/new/under review), shortlisted, interviews (scheduled/completed), offers (issued/accepted/declined), conversion & hiring trend | `company/page.tsx` |
| **Job posting (6.3)** — title, requisition ID, department, description, employment type, location/mode, salary or stipend + period, eligibility (degree, branch, batch, CGPA, backlogs), mandatory & preferred skills, openings, deadline, hiring stages, expected joining, target audience, screening questions & required documents; draft, preview, submit for approval, publish, edit, close, archive | `company/jobs`, `components/forms/job-form.tsx` |
| **ATS (6.4)** — filter/sort, resumes & profiles, eligibility check & screening answers, notes, shortlist/reject/hold, stages (Kanban), interviews, offers, CSV/Excel export, funnel analytics | `company/candidates` |
| **Interviews (6.5)** — one-to-one / panel, online / in-person / campus / phone, time zone, round, status, feedback & scores, final decision, conflict prevention, reminders, auditable reschedule/cancel history | `services/hiring.ts` |
| **Offers (6.6)** — approved templates (generated PDF letters), compensation & joining, documents, versions, accept / decline / request clarification, timestamps, joining confirmation | `company/offers/templates`, `student/offers` |
| **College (7.1–7.3)** — onboarding (affiliation, accreditation, placement contacts, departments), CSV/XLSX import, academic verification, departments & batches, drives, employer invitations, eligibility-based lists, announcements, offer & joining tracking, placement verification, analytics by department/batch/employer, **placement policy** (multiple-offer limit, dream-offer rule, active-application cap, drive thresholds) | `src/app/college` |
| **Admin (9.1–9.2)** — user & org management, job approval & moderation, recruitment monitoring, website content (FAQs, testimonials, banner), contact messages, support tickets, audit logs, reports, settings & master data, **Platform Admin vs Super Admin**, role/permission matrix (view/create/edit/approve/export/delete), audited overrides | `src/app/admin`, `lib/permissions.ts` |
| **Shared (10)** — email/mobile verification, password reset, **MFA (TOTP) with recovery codes**, per-device session management, suspension; in-app + email + SMS notifications; search with pagination, sorting & saved filters; private documents with size limits, magic-byte checks, **malware scanning**, signed links, **retention job**; reports with date filters, CSV/Excel and metric definitions | `lib/auth`, `lib/storage`, `lib/export.ts`, `lib/metrics.ts` |
| **UI/UX (11)** — Logixa brand (logo, navy/blue/teal palette), role-specific menus, loading/empty/error states, labels & keyboard navigation (skip link, landmarks), responsive layouts | `components/brand`, `app/globals.css` |

**Open business decisions (section 18)** that are now configurable in *Admin → System settings*: open vs partner-college-only student registration (#1), job approval required (#3), college eligibility/placement policies (#4, #9 via the college's policy), MFA for admins, phone verification, data-retention period, and the degree/branch master data.

---

## Tests

```bash
npm test          # needs `npm run db:start`; uses TEST_DATABASE_URL (database name must contain "test")
npm run smoke     # with the app running: renders every page of every portal as each demo role, checks access control and exports
```

CI runs all of this on every pull request into `main` (see *CI/CD* below).

52 Vitest tests run against a real MongoDB replica set through the service layer (the same code the UI calls):

| File | Covers |
|---|---|
| `auth.test.ts` | Registration (student fields, mobile normalisation), email verification, login, reset, company onboarding + declaration |
| `recruitment.test.ts` | Job → apply → stages → interview → offer → hire |
| `college.test.ts` | CSV import, drives, internships, analytics |
| `security.test.ts` | Cross-tenant isolation, consent, suspension, signed URLs, dashboard numbers vs DB |
| `p0.test.ts` | Mobile OTP, MFA, Platform vs Super Admin, job approval/archive, degree eligibility & required documents, placement policy (dream offer, offer limit), interview conflicts & history, offer templates/versions/clarification/joining, placement & academic verification, announcements, content, contact, saved searches, retention |
| `mongo.test.ts` | MongoDB specifics: explicit nulls, partial unique indexes, one-active-application key, `lt`/`lte` null behaviour |
| `events.test.ts`, `public-site.test.ts`, `demo.test.ts` | Events & certificates, public job board, demo login |

`npm run build`, `npm run typecheck` and `npx next lint` pass with no warnings.

---

## Architecture

```
src/
  lib/
    services/      ← business logic + server-side authorization (tenant checks in every query)
    auth/          ← sessions, MFA (TOTP), phone OTP, guards, Supabase adapter
    permissions.ts ← role groups used by the guards AND rendered as the admin permission matrix
    db.ts / db-normalize.ts ← Prisma client + MongoDB null normalisation (see below)
    storage/       ← private files: local disk (HMAC-signed URLs) or Supabase; malware scan
    email/ sms.ts notify.ts audit.ts export.ts metrics.ts validation/
  server/actions/  ← thin "use server" wrappers: getActor() → service → revalidate
  app/             ← (site) public website, (auth), student/ company/ college/ admin/ portals, api/
  components/      ← ui/ (design system), app/ (shell, charts, forms), site/, brand/
prisma/            ← schema (MongoDB), seed
scripts/           ← dev-db.mjs (local replica set), db-indexes.mjs (partial indexes), smoke-pages.ts
tests/             ← Vitest suites against real MongoDB
```

### MongoDB notes (read before writing queries)
- **Replica set required** — Prisma uses transactions.
- **Explicit nulls**: MongoDB leaves unset fields *missing*, and Prisma's `{ field: null }` only matches stored nulls. `lib/db-normalize.ts` makes every write store `null` for omitted optional fields (and `[]` for lists), so null filters behave like SQL.
- **`lt` / `lte` also match `null`** on MongoDB. Add `not: null` when filtering an optional field with `lt`/`lte` (e.g. `{ deadline: { lt: now, not: null } }`). There is a regression test for this.
- **Unique optional fields** (`externalAuthId`, `portfolioSlug`, internship `applicationId`, one default resume) use partial unique indexes created by `scripts/db-indexes.mjs` (`npm run db:push` runs it). "One active application per job" is enforced by a unique `activeKey`.
- No migrations: `prisma db push` syncs collections and indexes non-destructively.

### Security model
- Every service call re-derives the actor from the session and checks role, org membership, org status and ownership; queries are always scoped (`where: { job: { orgId } }` etc.), so a foreign ID returns *Not found*.
- Role groups live in `lib/permissions.ts`; the admin **Roles & permissions** page renders the same definitions. Platform Admins handle operations; settings, billing, admin accounts and overrides are Super Admin only and audited.
- MFA (TOTP, secrets AES-GCM encrypted with `APP_SECRET`, hashed single-use recovery codes); optionally mandatory for admins.
- Files are private, served via short-lived signed URLs after authorization; uploads are validated by extension, size, magic bytes and malware scan.
- bcrypt (cost 12), hashed session/reset/OTP tokens with expiry and attempt limits, rate limiting, audit log for admin & security events.

---

## Configuration

See `.env.example` for every variable.

| Integration | Env vars | Status |
|---|---|---|
| MongoDB | `DATABASE_URL` (replica set) | Required. Tested (local single-node replica set, MongoDB 8.3). |
| Built-in auth | `AUTH_PROVIDER=local` | Tested, incl. MFA. |
| Supabase Auth / Storage | `AUTH_PROVIDER=supabase`, `STORAGE_PROVIDER=supabase`, `SUPABASE_*` | Adapters implemented, **not tested** (no project available). |
| SMTP email | `SMTP_*`, `EMAIL_FROM` | Implemented, **not tested** against a real server; failures are recorded in the outbox. |
| SMS (mobile OTP) | `SMS_PROVIDER=twilio` or `webhook` + credentials | Implemented, **not tested** against a real gateway. Without it, codes go to the outbox. |
| Malware scanning | `CLAMAV_HOST`, `CLAMAV_PORT` | EICAR signature check tested; ClamAV client implemented, **not tested** against a daemon. |
| Scheduled jobs | `CRON_SECRET`; call `POST /api/cron/reminders` (~15 min) and `POST /api/cron/retention` (daily) | Tested at service level. Needs an external scheduler. |
| Payments | — | P2, not integrated. Subscriptions are managed manually by the Super Admin. |

---

## Deployment

**Docker Compose** (MongoDB replica set + app):
```bash
cp .env.example .env    # set APP_SECRET, CRON_SECRET, APP_URL, SMTP_*, SMS_* …
docker compose up --build -d
docker compose run --rm seed     # optional demo data
```
On every `up`, a one-off `migrate` job syncs collections and indexes (non-destructive) before the app starts. The app binds to `127.0.0.1:${APP_PORT:-3000}` only, has a healthcheck on `/api/health`, and stores uploads in the `uploads` volume; MongoDB is not published outside Docker and its cache is capped by `MONGO_CACHE_GB` (default 0.5). Put nginx or Caddy with TLS in front, and schedule the two cron endpoints.

On a review/staging server without SMTP or an SMS gateway, `SHOW_UNSENT_MESSAGES=true` shows people the verification link and mobile code for their own account on screen. Turn it off once email and SMS are configured.

**Any Node host:** `npm ci && npm run db:push && npm run build && npm start` with a MongoDB Atlas (or other replica-set) URL. For more than one instance, move the in-memory rate limiter (`src/lib/rate-limit.ts`) to Redis.

### CI/CD (GitHub Actions)

| Workflow | When | What |
|---|---|---|
| `ci.yml` | Pull requests into `main` (opened or updated), pushes to `demo-old`, and *Run workflow* (Deploy starts it on `main` when nothing tested a commit; never deploys by itself) | Three jobs. In parallel: `Checks` (lint, type-check, every test against a MongoDB replica set in Docker) and the release images built once; then `Smoke test and publish`: those exact images are smoke-tested (`scripts/ci-smoke-image.sh`: every page with demo data). Only then are the digests tagged `sha-<commit>` and `<tree id>` |
| `deploy.yml` | Every push to `main` (or *Run workflow*) | Finds the images CI tested for that commit, pins their digests and releases exactly those on logixa.drawlead.com (starts CI on `main` first if nothing tested it). One job. The server never builds; it checks the running image and puts the previous version back automatically if the new one doesn't report healthy |
| `rollback.yml` | *Run workflow* | Puts the previous release back |

So the normal flow is: work on a feature branch → open a pull request into `main` (CI runs on it and on every push to it; pushing a branch without a pull request runs nothing) → when `Smoke test and publish` is green, merge it → it goes live in about a minute. Server-side details and the one-time setup are in `deploy/README.md`.

---

## Status

**Verified in this environment:** all 52 tests pass; `next build`, typecheck and lint pass; the smoke crawler renders 125 pages / access-control checks / exports successfully against the production build with seeded data; key pages were checked visually in headless Chrome.

**Not verified / limitations**
- No browser-driven end-to-end tests (forms, drag-and-drop, dialogs were not clicked through automatically). Adding Playwright is the recommended next step.
- External integrations listed as "not tested" above need real credentials. Google/Microsoft sign-in (optional in 10.1) is not implemented.
- The Docker setup is deployed on the review server (logixa.drawlead.com) by the GitHub Actions pipeline; it was not built on the development machine.
- Notifications are in-app (polled), email and SMS-ready; no websocket push. Rate limiting is per process.
- Privacy Policy and Terms pages are drafts that need legal review.
- Questions in the client's annotated document that need a decision: *"can G2P do"* (campus workflow step 4) and *"value-add service: automated filtering and assessment by us"* (7.2) — automated eligibility filtering exists; an assessment service is not built.

**Out of scope for this release:** P1 Trainer portal, training programs, live projects, assessments, certificates for training (WF-10–12); P2 payments, subscriptions billing, advanced dashboards and integrations.

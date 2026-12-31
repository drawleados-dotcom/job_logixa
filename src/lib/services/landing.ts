import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { saveUpload } from "../storage";
import { DEFAULT_LANDING, isOldDesign, parseLanding, resolveLanding, type LandingContent } from "../landing/schema";
import { beforeDeadlineWhere } from "../job-status";

/** Published versions kept for the version history. */
const KEEP_VERSIONS = 30;
export const SITE_IMAGE_PREFIX = "site";

const newest = { orderBy: { createdAt: "desc" } } as const;

/** The live landing page (once per request). If it can't be read, the website shows its built-in content. */
export const getLanding = cache(async (): Promise<LandingContent> => {
  try {
    const v = await db.landingVersion.findFirst({ where: { status: "PUBLISHED" }, ...newest });
    return v ? resolveLanding(v.content) : DEFAULT_LANDING;
  } catch (e) {
    console.error("[landing] could not load the published page", e);
    return DEFAULT_LANDING;
  }
});

/** Verified companies with at least one open job, for the home page. Counted at most every 10 minutes; 0 if it can't be read. */
let hiring: { at: number; count: number } | null = null;
export async function hiringCompanyCount(): Promise<number> {
  if (hiring && Date.now() - hiring.at < 10 * 60_000) return hiring.count;
  try {
    const now = new Date();
    const count = await db.organization.count({
      where: { type: "COMPANY", status: "VERIFIED", jobs: { some: { status: "PUBLISHED", moderationStatus: { not: "REMOVED" }, ...beforeDeadlineWhere() } } },
    });
    hiring = { at: Date.now(), count };
    return count;
  } catch (e) {
    console.error("[landing] could not count hiring companies", e);
    return 0;
  }
}

/** An open job as the landing page shows it: enough for a card, nothing a student would need to be signed in for. */
export type OpenJobPreview = {
  id: string; title: string; company: string; location: string; workMode: string; employmentType: string;
  salaryMin: number | null; salaryMax: number | null; currency: string; stipend: number | null;
};

/**
 * The newest open jobs any student may apply to (published, verified company, not past the deadline, open to all
 * colleges, not a campus drive), for the landing page. Read at most every 5 minutes; none if they can't be read.
 */
let openJobs: { at: number; jobs: OpenJobPreview[] } | null = null;
export async function openJobsPreview(): Promise<OpenJobPreview[]> {
  if (openJobs && Date.now() - openJobs.at < 5 * 60_000) return openJobs.jobs;
  try {
    const now = new Date();
    const rows = await db.job.findMany({
      // A field never written (older records) counts as empty, like null
      where: {
        status: "PUBLISHED", moderationStatus: { not: "REMOVED" }, collegeRestriction: "OPEN_TO_ALL", org: { status: "VERIFIED" },
        AND: [
          { OR: [{ driveId: null }, { driveId: { isSet: false } }] },
          beforeDeadlineWhere(),
        ],
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 6,
      select: { id: true, title: true, location: true, workMode: true, employmentType: true, salaryMin: true, salaryMax: true, currency: true, stipend: true, org: { select: { name: true } } },
    });
    const jobs = rows.map(({ org, ...j }) => ({ ...j, company: org.name }));
    openJobs = { at: Date.now(), jobs };
    return jobs;
  } catch (e) {
    console.error("[landing] could not read open jobs", e);
    return [];
  }
}

/** What an admin edits and previews: the draft, or the live page when there's none. */
export async function getLandingDraft(actor: Actor | null): Promise<LandingContent> {
  requireAdmin(actor);
  const draft = await db.landingVersion.findFirst({ where: { status: "DRAFT" }, ...newest });
  return draft ? resolveLanding(draft.content) : getLanding();
}

/** Who last saved the draft, and the published versions, newest (live) first. `oldDesign`: saved for the design before this one. */
export async function landingHistory(actor: Actor | null) {
  requireAdmin(actor);
  const select = { id: true, note: true, authorName: true, createdAt: true, updatedAt: true } as const;
  const [draft, versions] = await Promise.all([
    db.landingVersion.findFirst({ where: { status: "DRAFT" }, ...newest, select }),
    db.landingVersion.findMany({ where: { status: "PUBLISHED" }, ...newest, take: KEEP_VERSIONS, select: { ...select, content: true } }),
  ]);
  return { draft, versions: versions.map(({ content, ...v }) => ({ ...v, oldDesign: isOldDesign(content) })) };
}

function checked(input: unknown) {
  const r = parseLanding(input);
  if (!r.ok) throw new AppError(r.error);
  return r.content as unknown as Prisma.InputJsonValue;
}

export async function saveLandingDraft(actor: Actor | null, input: unknown) {
  const admin = requireAdmin(actor);
  const content = checked(input);
  const draft = await db.landingVersion.findFirst({ where: { status: "DRAFT" }, ...newest });
  const by = { createdById: admin.id, authorName: admin.name };
  if (draft) await db.landingVersion.update({ where: { id: draft.id }, data: { content, ...by } });
  else await db.landingVersion.create({ data: { status: "DRAFT", content, ...by } });
  await audit({ actorId: admin.id, action: "landing.draft_saved", entityType: "LandingPage" });
}

/** Puts `input` on the website and drops the draft. The version it replaces stays in the history. */
export async function publishLanding(actor: Actor | null, input: unknown, note?: string) {
  const admin = requireAdmin(actor);
  return goLive(admin, checked(input), note?.trim().slice(0, 200) || null, "landing.published");
}

/** Puts an earlier version back on the website, as a new version. A draft in progress is kept. */
export async function restoreLanding(actor: Actor | null, versionId: string) {
  const admin = requireAdmin(actor);
  const v = await db.landingVersion.findFirst({ where: { id: versionId, status: "PUBLISHED" } });
  if (!v) throw new NotFoundError("Version");
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(v.createdAt);
  return goLive(admin, v.content as Prisma.InputJsonValue, `Restored the version of ${when}`, "landing.restored", true);
}

async function goLive(admin: Actor, content: Prisma.InputJsonValue, note: string | null, action: string, keepDraft = false) {
  const id = await db.$transaction(async (tx) => {
    const v = await tx.landingVersion.create({ data: { status: "PUBLISHED", content, note, createdById: admin.id, authorName: admin.name } });
    if (!keepDraft) await tx.landingVersion.deleteMany({ where: { status: "DRAFT" } });
    await audit({ actorId: admin.id, action, entityType: "LandingPage", entityId: v.id, meta: { note } }, tx);
    return v.id;
  });
  const old = await db.landingVersion.findMany({ where: { status: "PUBLISHED" }, ...newest, skip: KEEP_VERSIONS, select: { id: true } });
  if (old.length) await db.landingVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
  return id;
}

/** Throws the draft away: the editor opens the live page again. */
export async function discardLandingDraft(actor: Actor | null) {
  const admin = requireAdmin(actor);
  const r = await db.landingVersion.deleteMany({ where: { status: "DRAFT" } });
  if (r.count) await audit({ actorId: admin.id, action: "landing.draft_discarded", entityType: "LandingPage" });
}

/** Stores an image for the website and returns its public address (app/api/site-images). */
export async function uploadSiteImage(actor: Actor | null, file: File | null) {
  const admin = requireAdmin(actor);
  const { key } = await saveUpload(file, "image", SITE_IMAGE_PREFIX);
  await audit({ actorId: admin.id, action: "landing.image_uploaded", entityType: "LandingPage", meta: { key } });
  return `/api/site-images/${key.slice(SITE_IMAGE_PREFIX.length + 1)}`;
}

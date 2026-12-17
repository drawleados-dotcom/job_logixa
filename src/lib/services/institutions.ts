import { Prisma, type InstitutionKind, type InstitutionReview } from "@prisma/client";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "../audit";
import { notify } from "../notify";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { isListedInstitution, normalizePlace, type Place } from "../places";

/**
 * College and university names that students type because they aren't in the lists (the world list in
 * data/places and the partner colleges). Each spelling waits for a Platform Admin or Super Admin, who
 * approves it (it joins the lists), replaces it with a listed name, or rejects it. The student's account
 * works meanwhile; only the name is marked as pending on their profile.
 */

export const INSTITUTION_LABEL: Record<InstitutionKind, string> = { COLLEGE: "college", UNIVERSITY: "university" };

async function activeAdminIds() {
  const admins = await db.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
  return admins.map((a) => a.id);
}

/** Partner colleges and the universities they're affiliated to, as normalized names. */
async function partnerKeys() {
  const orgs = await db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { name: true, universityAffiliation: true } });
  return new Set(orgs.flatMap((o) => [o.name, o.universityAffiliation]).filter((n): n is string => !!n).map(normalizePlace));
}

/** Whether a name is in the lists: the world list, a partner college, or one an admin approved. */
async function isListed(kind: InstitutionKind, name: string, partners?: Set<string>) {
  const key = normalizePlace(name);
  if (!key || isListedInstitution(name) || (partners ?? (await partnerKeys())).has(key)) return true;
  return !!(await db.institutionName.findFirst({ where: { kind, key, status: "APPROVED" }, select: { id: true } }));
}

type Outcome = { name: string | null; review: InstitutionReview | null; created: boolean };

/** What a typed name becomes: listed (kept), replaced by its listed name, or pending / rejected. */
async function resolve(kind: InstitutionKind, typed: string | null, ctx: { city: string | null; userId: string; partners: Set<string> }, retry = true): Promise<Outcome> {
  const name = typed?.trim();
  if (!name) return { name: typed, review: null, created: false };
  const key = normalizePlace(name);
  if (!key || isListedInstitution(name) || ctx.partners.has(key)) return { name, review: null, created: false };
  const entry = await db.institutionName.findUnique({ where: { kind_key: { kind, key } } });
  if (!entry) {
    try {
      await db.institutionName.create({ data: { kind, name, key, spellings: [name], city: kind === "COLLEGE" ? ctx.city : null, requestedById: ctx.userId } });
      return { name, review: "PENDING", created: true };
    } catch (e) {
      // Another student typed it at the same moment: use theirs.
      if (retry && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return resolve(kind, typed, ctx, false);
      throw e;
    }
  }
  if (entry.status === "APPROVED") return { name: entry.name, review: null, created: false };
  if (entry.status === "REPLACED" && entry.replacement) return { name: entry.replacement, review: null, created: false };
  if (!entry.spellings.includes(name)) await db.institutionName.update({ where: { id: entry.id }, data: { spellings: { push: name } } });
  return { name, review: entry.status === "REJECTED" ? "REJECTED" : "PENDING", created: false };
}

/**
 * Checks a student's typed college and university names, after sign-up and after they edit their
 * academic details. A name in the lists is kept; one an admin replaced takes the listed name; any
 * other is marked PENDING (a new one is sent to the admins) or stays REJECTED.
 */
export async function reviewStudentInstitutions(studentId: string) {
  const p = await db.studentProfile.findUnique({
    where: { id: studentId },
    select: { userId: true, collegeName: true, collegeCity: true, university: true, collegeNameReview: true, universityReview: true, user: { select: { name: true } } },
  });
  if (!p) return;
  const ctx = { city: p.collegeCity, userId: p.userId, partners: await partnerKeys() };
  const college = await resolve("COLLEGE", p.collegeName, ctx);
  const university = await resolve("UNIVERSITY", p.university, ctx);
  const data: Prisma.StudentProfileUpdateInput = {};
  if (college.name !== p.collegeName) data.collegeName = college.name;
  if (college.review !== p.collegeNameReview) data.collegeNameReview = college.review;
  if (university.name !== p.university) data.university = university.name;
  if (university.review !== p.universityReview) data.universityReview = university.review;
  if (Object.keys(data).length) await db.studentProfile.update({ where: { id: studentId }, data });

  const created = ([["COLLEGE", college], ["UNIVERSITY", university]] as const).filter(([, o]) => o.created);
  if (created.length) {
    const userIds = await activeAdminIds();
    await Promise.all(created.map(([kind, o]) => notify({
      userIds, type: "institution.submitted", email: false,
      title: `New ${INSTITUTION_LABEL[kind]} name to review: ${o.name}`,
      body: `${p.user.name} typed a ${INSTITUTION_LABEL[kind]} name that isn't in the list. Approve, fix or reject it.`,
      link: "/admin/institutions",
    })));
  }
}

/** Approved names matching a search, for the college and university pickers (with the world list). */
export async function searchApprovedInstitutions(kind: InstitutionKind, query: string, limit: number): Promise<Place[]> {
  const q = normalizePlace(query);
  if (q.length < 2) return [];
  const rows = await db.institutionName.findMany({ where: { kind, status: "APPROVED", key: { contains: q } }, orderBy: { name: "asc" }, take: limit, select: { name: true, city: true } });
  return rows.map((r) => ({ name: r.name, city: r.city, state: null, country: "", cc: "", label: r.city ? `${r.name} — ${r.city}` : r.name }));
}

export type InstitutionDecision = { action: "approve" | "replace" | "reject"; name?: string; note?: string };

/**
 * An admin's decision on a typed name, applied to every student who typed it.
 * - approve: the name joins the lists. Approved under another spelling, that spelling is approved
 *   and this one replaced by it.
 * - replace: students get the listed name instead (a typo, or another name for a listed college).
 * - reject: students are asked to choose again, with the admin's reason.
 */
export async function decideInstitutionName(actor: Actor | null, id: string, d: InstitutionDecision, ip?: string) {
  const admin = requireAdmin(actor);
  const entry = await db.institutionName.findUnique({ where: { id } });
  if (!entry) throw new NotFoundError("Name");
  const label = INSTITUTION_LABEL[entry.kind];
  const name = d.name?.trim().replace(/\s+/g, " ");
  const note = d.note?.trim();
  const reviewed = { reviewedById: admin.id, reviewedAt: new Date() };
  let final: string | null = null; // the name students get; null when rejected
  let spellings = entry.spellings; // students whose profile has one of these get the decision

  if (d.action === "approve") {
    final = name || entry.name;
    const key = normalizePlace(final);
    if (!key) throw new AppError("Enter the name");
    if (key === entry.key) {
      await db.institutionName.update({ where: { id }, data: { status: "APPROVED", name: final, replacement: null, note: null, ...reviewed } });
    } else {
      // Approved as spelled differently: that spelling joins the lists and this one points to it. Students
      // who typed that spelling (if it was waiting too) are approved with it.
      const target = await db.institutionName.findUnique({ where: { kind_key: { kind: entry.kind, key } } });
      spellings = [...new Set([...entry.spellings, ...(target?.spellings ?? [])])];
      await db.$transaction([
        db.institutionName.upsert({
          where: { kind_key: { kind: entry.kind, key } },
          create: { kind: entry.kind, name: final, key, spellings: [final], city: entry.city, status: "APPROVED", requestedById: entry.requestedById, ...reviewed },
          update: { status: "APPROVED", name: final, replacement: null, note: null, ...reviewed },
        }),
        db.institutionName.update({ where: { id }, data: { status: "REPLACED", replacement: final, note: null, ...reviewed } }),
      ]);
    }
  } else if (d.action === "replace") {
    if (!name) throw new AppError(`Choose the listed ${label} name`);
    if (normalizePlace(name) === entry.key) throw new AppError("That's the same name: approve it instead");
    if (!(await isListed(entry.kind, name))) throw new AppError(`"${name}" isn't in the list. Pick a name from the suggestions, or approve this one under the right spelling.`);
    final = name;
    await db.institutionName.update({ where: { id }, data: { status: "REPLACED", replacement: final, note: null, ...reviewed } });
  } else if (d.action === "reject") {
    if (!note) throw new AppError("A reason is required: the students see it");
    await db.institutionName.update({ where: { id }, data: { status: "REJECTED", replacement: null, note, ...reviewed } });
  } else throw new AppError("Unknown decision");

  // Every student whose profile still has one of the spellings.
  const college = entry.kind === "COLLEGE";
  const where: Prisma.StudentProfileWhereInput = college ? { collegeName: { in: spellings } } : { university: { in: spellings } };
  const data: Prisma.StudentProfileUpdateManyMutationInput = final
    ? college ? { collegeName: final, collegeNameReview: null } : { university: final, universityReview: null }
    : college ? { collegeNameReview: "REJECTED" } : { universityReview: "REJECTED" };
  const students = await db.studentProfile.findMany({ where, select: { userId: true, collegeName: true, university: true } });
  await db.studentProfile.updateMany({ where, data });
  await audit({ actorId: admin.id, action: `institution.${d.action === "approve" ? "approved" : d.action === "replace" ? "replaced" : "rejected"}`, entityType: "InstitutionName", entityId: id, meta: { kind: entry.kind, name: entry.name, final, note: note ?? null, students: students.length }, ip });

  if (d.action === "reject") {
    await notify({ userIds: students.map((s) => s.userId), type: "institution.rejected", title: `Choose your ${label} again`, body: `"${entry.name}" wasn't approved: ${(note ?? "").replace(/[.!?]*$/, ".")} Pick your ${label} from the list in your academic details, or type its full official name.`, link: "/student/profile#academic" });
  } else {
    // Students whose name changed (not those who already had this spelling) are told.
    const changed = students.filter((s) => (college ? s.collegeName : s.university) !== final).map((s) => s.userId);
    if (changed.length) await notify({ userIds: changed, type: "institution.replaced", title: `Your ${label} name was updated`, body: `We changed "${entry.name}" to "${final}" on your profile, as it's spelled in our list.`, link: "/student/profile#academic", email: false });
  }
  return { students: students.length };
}

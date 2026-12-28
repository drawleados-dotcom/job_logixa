import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db, type Tx } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit, activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireStudent } from "../auth/guards";
import { portfolioSlug } from "../auth/service";
import type { Actor } from "../auth/actor";
import { assetUrl, privateUrl, storage } from "../storage";
import { randomToken } from "../crypto";
import { generateResumePdf, layoutAllTemplates, photoFormat, type ResumeData } from "../pdf";
import { formatDate, resumeFileName, slugify } from "../utils";
import { MAX_PROJECT_FILES, isOnResume, projectText } from "../projects";
import { DEFAULT_RESUME_TEMPLATE, RESUME_KINDS, type ResumeKind, type StudentTemplate } from "../resume-templates";
import { templatesForStudent } from "./resume-templates";
import {
  academicSchema, achievementSchema, certificationSchema, educationSchema, experienceSchema, personalFields, personalSchema, preferencesSchema,
  improvedResumeSchema, privacySchema, projectDetailsSchema, projectDraftSchema, projectSchema, resumeBuilderSchema, resumeDetailsSchema, resumeDownloadSchema, resumeDraftSchema, resumeSaveDraftSchema, skillsSchema, studentOnboardingSchema,
  type ResumeBuilderInput, type ResumeDetails, type ResumeDownloadInput,
} from "../validation/student";
import type { CodingProfile, DocumentKind } from "@prisma/client";
import { PLACEMENT_ROLES } from "../auth/guards";
import { getSetting } from "./settings";
import { profileStrength } from "../profile-strength";
import { CODING_LINKS, withCodingLink, type CodingLinkField } from "../profile-links";
import { reviewStudentInstitutions } from "./institutions";

/** Validates that a department/course belongs to the given college (prevents cross-tenant references). */
async function validateAcademicRefs(tx: Tx, collegeId?: string | null, departmentId?: string | null, courseId?: string | null) {
  if (collegeId) {
    const college = await tx.organization.findFirst({ where: { id: collegeId, type: "COLLEGE", status: "VERIFIED" } });
    if (!college) throw new AppError("Selected college is not available");
  }
  if (departmentId) {
    if (!collegeId) throw new AppError("Select a college before choosing a department");
    const d = await tx.department.findFirst({ where: { id: departmentId, orgId: collegeId } });
    if (!d) throw new AppError("Department does not belong to the selected college");
  }
  if (courseId) {
    const c = await tx.course.findFirst({ where: { id: courseId, departmentId: departmentId ?? "-" } });
    if (!c) throw new AppError("Course does not belong to the selected department");
  }
}

/** Changing college puts the link into PENDING until the college verifies it. */
async function applyCollegeChange(tx: Tx, studentId: string, currentCollegeId: string | null, nextCollegeId: string | null | undefined) {
  if ((nextCollegeId ?? null) === currentCollegeId) return null;
  await tx.studentProfile.update({ where: { id: studentId }, data: { collegeId: nextCollegeId ?? null, collegeLinkStatus: nextCollegeId ? "PENDING" : "NONE" } });
  return nextCollegeId ?? null;
}

async function notifyCollegeOfLinkRequest(collegeId: string, studentName: string) {
  await notify({
    userIds: await orgMemberIds(collegeId, PLACEMENT_ROLES),
    type: "college.link_request",
    title: "Student verification request",
    body: `${studentName} says they study at your institution. Verify them in Students → Pending verification.`,
    link: "/college/students?link=PENDING",
  });
}

export async function completeStudentOnboarding(actor: Actor | null, input: unknown) {
  const { actor: a, studentId } = requireStudent(actor);
  const v = studentOnboardingSchema.parse(input);
  if (!a.phoneVerified && (await getSetting("requirePhoneVerification"))) throw new AppError("Verify your mobile number first");
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const collegeId = v.collegeId ?? profile.collegeId ?? undefined; // set at registration
  let linked: string | null = null;
  await db.$transaction(async (tx) => {
    await validateAcademicRefs(tx, collegeId, v.departmentId);
    await tx.studentProfile.update({
      where: { id: studentId },
      data: {
        headline: v.headline, phone: a.phone ?? undefined, city: v.city ?? profile.city, country: v.country ?? profile.country ?? "India",
        departmentId: v.departmentId ?? null, rollNumber: v.rollNumber ?? profile.rollNumber, graduationYear: v.graduationYear ?? profile.graduationYear,
        cgpa: v.cgpa, activeBacklogs: v.activeBacklogs ?? 0, skills: v.skills, skillDetails: v.skills.map((name) => ({ name, level: "INTERMEDIATE" as const, category: "TECHNICAL" })),
        preferredRoles: v.preferredRoles, preferredLocations: v.preferredLocations, availability: v.availability, linkedinUrl: v.linkedinUrl, githubUrl: v.githubUrl,
      },
    });
    linked = await applyCollegeChange(tx, studentId, profile.collegeId, collegeId);
    await tx.user.update({ where: { id: a.id }, data: { onboardedAt: new Date() } });
  });
  if (linked) await notifyCollegeOfLinkRequest(linked, a.name);
}

/**
 * Personal details and links, edited in separate dialogs: only the fields a form sends are saved,
 * and a field sent empty is cleared. The name is the account's. HackerRank and LeetCode links are
 * saved in the coding profiles.
 */
export async function updatePersonal(actor: Actor | null, input: unknown) {
  const { actor: a, studentId } = requireStudent(actor);
  const v = personalSchema.parse(input) as Record<string, unknown>;
  const sent = Object.keys(input && typeof input === "object" ? input : {}).filter((k) => k in personalFields.shape);
  const { name, hackerrankUrl, leetcodeUrl, ...profile } = Object.fromEntries(sent.map((k) => [k, v[k] === "" ? null : v[k] ?? null])) as Record<string, unknown>;
  const codingLinks = Object.entries({ hackerrankUrl, leetcodeUrl }).filter(([, url]) => url !== undefined) as [CodingLinkField, string | null][];
  await db.$transaction(async (tx) => {
    if (codingLinks.length) {
      const { codingProfiles } = await tx.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { codingProfiles: true } });
      const next = codingLinks.reduce<CodingProfile[]>((list, [field, url]) => withCodingLink(list, CODING_LINKS[field], url), codingProfiles);
      profile.codingProfiles = { set: next };
    }
    if (Object.keys(profile).length) await tx.studentProfile.update({ where: { id: studentId }, data: profile });
    if (typeof name === "string") await tx.user.update({ where: { id: a.id }, data: { name } });
  });
}

/** Academic details: a field sent empty is cleared, one that isn't sent is kept. */
export async function updateAcademic(actor: Actor | null, input: unknown) {
  const { actor: a, studentId } = requireStudent(actor);
  const parsed = academicSchema.parse(input);
  // Prisma leaves an undefined field unchanged, so a field sent empty is saved as null (backlogs, always a number, as 0).
  const cleared = Object.fromEntries((Object.keys(parsed) as (keyof typeof parsed)[])
    .filter((k) => k in (input as object) && (parsed[k] === undefined || parsed[k] === ""))
    .map((k) => [k, k === "activeBacklogs" ? 0 : null]));
  const v = { ...parsed, ...cleared } as { [K in keyof typeof parsed]: (typeof parsed)[K] | null } & { activeBacklogs?: number };
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  // Once a college has verified a student, academic records are owned by the college.
  const locked = profile.collegeLinkStatus === "VERIFIED" && (v.collegeId ?? null) === profile.collegeId;
  let linked: string | null = null;
  await db.$transaction(async (tx) => {
    await validateAcademicRefs(tx, v.collegeId, v.departmentId, v.courseId);
    const { collegeId, ...rest } = v;
    // A different institution: the old one's city, university and roll number no longer apply.
    const moved = (collegeId ?? null) !== profile.collegeId || (!collegeId && (rest.collegeName ?? null) !== profile.collegeName);
    const fromOldCollege = moved ? { collegeCity: rest.collegeCity ?? null, university: rest.university ?? null, rollNumber: rest.rollNumber ?? null } : {};
    // Once verified, the college owns department, course, degree/branch, batch, CGPA and backlogs.
    const data = locked
      ? { percentage10: rest.percentage10, percentage12: rest.percentage12, enrollmentYear: rest.enrollmentYear, university: rest.university, collegeCity: rest.collegeCity }
      : { ...rest, ...fromOldCollege, departmentId: rest.departmentId ?? null, courseId: rest.courseId ?? null, collegeName: collegeId ? null : rest.collegeName ?? null, academicVerifiedAt: null, academicVerifiedById: null };
    await tx.studentProfile.update({ where: { id: studentId }, data });
    linked = await applyCollegeChange(tx, studentId, profile.collegeId, collegeId);
  });
  if (linked) await notifyCollegeOfLinkRequest(linked, a.name);
  // A typed college or university name that isn't in the lists waits for an admin.
  await reviewStudentInstitutions(studentId);
  return { locked };
}

/**
 * Job Preferences. Skills are the profile's skills: ones already there keep their proficiency, new
 * ones start as intermediate. A typed skill takes the spelling open jobs use ("typescript" →
 * "TypeScript"), because jobs are matched on the exact name.
 */
export async function updatePreferences(actor: Actor | null, input: unknown) {
  const { studentId } = requireStudent(actor);
  const { skills: names, ...v } = preferencesSchema.parse(input);
  const [current, jobs] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { skillDetails: true } }),
    db.job.findMany({ where: { status: "PUBLISHED" }, select: { skills: true }, orderBy: { publishedAt: "desc" }, take: 500 }),
  ]);
  const spelling = new Map(jobs.flatMap((j) => j.skills).map((s) => [s.toLowerCase(), s]));
  const existing = new Map(current.skillDetails.map((s) => [s.name.toLowerCase(), s]));
  const seen = new Set<string>();
  const skillDetails = names
    .filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
    .map((n) => existing.get(n.toLowerCase()) ?? { name: spelling.get(n.toLowerCase()) ?? n, level: "INTERMEDIATE" as const, category: "TECHNICAL" });
  await db.studentProfile.update({
    where: { id: studentId },
    data: {
      ...v,
      // A field left empty clears the saved value (undefined would leave it unchanged).
      expectedSalaryMin: v.expectedSalaryMin ?? null,
      expectedSalaryMax: v.expectedSalaryMax ?? null,
      totalExperienceYears: v.totalExperienceYears ?? 0,
      availability: v.availability ?? null,
      availableFrom: v.availability === "FROM_DATE" ? v.availableFrom ?? null : null,
      skillDetails: { set: skillDetails },
      skills: skillDetails.map((s) => s.name),
    },
  });
}

export async function updatePrivacy(actor: Actor | null, input: unknown) {
  const { actor: a, studentId } = requireStudent(actor);
  const v = privacySchema.parse(input);
  await db.studentProfile.update({ where: { id: studentId }, data: v });
  await audit({ actorId: a.id, action: "student.privacy_updated", entityType: "StudentProfile", entityId: studentId, meta: v });
}

// ───────── Repeatable profile sections ─────────

const SECTIONS = {
  education: { schema: educationSchema, model: "education" },
  certification: { schema: certificationSchema, model: "certification" },
  experience: { schema: experienceSchema, model: "experience" },
  achievement: { schema: achievementSchema, model: "achievement" },
  project: { schema: projectSchema, model: "project" },
} as const;
export type SectionKind = keyof typeof SECTIONS;

export async function upsertSection(actor: Actor | null, kind: SectionKind, input: unknown) {
  const { studentId } = requireStudent(actor);
  const cfg = SECTIONS[kind];
  if (!cfg) throw new AppError("Unknown section");
  if (kind === "project") await publishFromProfile(studentId, input);
  const { id, ...parsed } = cfg.schema.parse(input) as { id?: string } & Record<string, unknown>;
  // The form always holds the whole entry, so an optional field that is missing was emptied: clear it
  // (undefined would keep the old value).
  const data = Object.fromEntries(Object.keys(cfg.schema.shape).filter((k) => k !== "id").map((k) => [k, parsed[k] === "" ? null : parsed[k] ?? null]));
  const delegate = (db as any)[cfg.model];
  if (id) {
    const r = await delegate.updateMany({ where: { id, studentId }, data });
    if (!r.count) throw new NotFoundError("Item");
    return id;
  }
  const row = await delegate.create({ data: { ...data, studentId } });
  return row.id as string;
}

/** A draft published with My Profile's short form is a draft no longer. */
async function publishFromProfile(studentId: string, input: unknown) {
  const v = projectSchema.parse(input);
  if (v.id && v.published) await db.project.updateMany({ where: { id: v.id, studentId, draft: true }, data: { draft: false, onResume: null, visibleToEmployers: null } });
}

export async function deleteSection(actor: Actor | null, kind: SectionKind, id: string) {
  const { studentId } = requireStudent(actor);
  const cfg = SECTIONS[kind];
  if (!cfg) throw new AppError("Unknown section");
  if (kind === "project") {
    const p = await db.project.findFirst({ where: { id, studentId } });
    if (p) await Promise.all(projectFileKeys(p).map(dropFile));
  }
  const r = await (db as any)[cfg.model].deleteMany({ where: { id, studentId } });
  if (!r.count) throw new NotFoundError("Item");
}

// ───────── Portfolio projects ─────────

const dropFile = (key: string) => storage().remove(key).catch((e) => console.error("[storage] remove failed", e));
const projectFileKeys = (p: { imageKey: string | null; files: { key: string }[] }) => [...new Set([p.imageKey, ...p.files.map((f) => f.key)].filter((k): k is string => !!k))];

async function ownProject(studentId: string, id: string) {
  const p = await db.project.findFirst({ where: { id, studentId } });
  if (!p) throw new NotFoundError("Project");
  return p;
}

/** Add Project and Edit Project. A draft only needs a title, and stays out of the portfolio, resumes and employers' view. */
export async function saveProject(actor: Actor | null, input: unknown, draft: boolean) {
  const { studentId } = requireStudent(actor);
  const { id, ...v } = (draft ? projectDraftSchema : projectDetailsSchema).parse(input);
  // The form holds the whole project, so a field that is missing was emptied.
  const text = (s?: string) => s || null;
  const data = {
    title: v.title, skills: v.skills, description: text(v.description), contribution: text(v.contribution), outcome: text(v.outcome),
    projectType: v.projectType ?? null, category: text(v.category), role: text(v.role), status: v.status ?? null,
    startDate: v.startDate ?? null, endDate: v.endDate ?? null, githubUrl: text(v.githubUrl), liveUrl: text(v.liveUrl),
    draft, published: !draft && v.published, onResume: !draft && v.onResume, visibleToEmployers: !draft && v.visibleToEmployers,
  };
  if (!id) return (await db.project.create({ data: { ...data, studentId } })).id;
  const r = await db.project.updateMany({ where: { id, studentId }, data });
  if (!r.count) throw new NotFoundError("Project");
  return id;
}

/** Throws before a file is stored when the project can't take another one. */
export async function checkProjectFileRoom(actor: Actor | null, projectId: string) {
  const { studentId } = requireStudent(actor);
  const p = await ownProject(studentId, projectId);
  if (p.files.length >= MAX_PROJECT_FILES) throw new AppError(`A project can have up to ${MAX_PROJECT_FILES} files. Remove one first.`);
}

/** Adds evidence to a project. The first picture becomes its cover. */
export async function addProjectFile(actor: Actor | null, projectId: string, file: { key: string; contentType: string; size: number; name: string }) {
  const { studentId } = requireStudent(actor);
  const p = await ownProject(studentId, projectId);
  const cover = !p.imageKey && file.contentType.startsWith("image/") ? { imageKey: file.key } : {};
  await db.project.update({ where: { id: p.id }, data: { files: { push: { key: file.key, name: file.name.slice(0, 150), mimeType: file.contentType, size: file.size } }, ...cover } });
}

/** Removes a file, or a cover from before projects had files. The next picture takes over as the cover. */
export async function removeProjectFile(actor: Actor | null, projectId: string, key: string) {
  const { studentId } = requireStudent(actor);
  const p = await ownProject(studentId, projectId);
  if (!projectFileKeys(p).includes(key)) throw new NotFoundError("File");
  const files = p.files.filter((f) => f.key !== key);
  const imageKey = p.imageKey === key ? files.find((f) => f.mimeType.startsWith("image/"))?.key ?? null : p.imageKey;
  await db.project.update({ where: { id: p.id }, data: { files: { set: files }, imageKey } });
  await dropFile(key);
}

/** A project with links to its cover and files. Callers check who is asking. */
export async function withProjectUrls<T extends { imageKey: string | null; files: { key: string; name: string; mimeType: string; size: number }[] }>(p: T) {
  const [coverUrl, evidence] = await Promise.all([assetUrl(p.imageKey), Promise.all(p.files.map(async (f) => ({ ...f, url: (await assetUrl(f.key))! })))]);
  return { ...p, coverUrl, evidence };
}

export async function listProjects(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  return db.project.findMany({ where: { studentId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
}
export async function getProject(actor: Actor | null, id: string) {
  const { studentId } = requireStudent(actor);
  return withProjectUrls(await ownProject(studentId, id));
}

// ───────── Profile completion ─────────

export async function profileCompletion(studentId: string) {
  const p = await db.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    include: {
      user: true,
      experiences: { select: { kind: true, title: true, company: true, location: true, startDate: true, endDate: true, current: true } },
      projects: { select: { title: true, description: true, skills: true } },
    },
  });
  return profileStrength({
    ...p,
    name: p.user.name,
    // Mobile verification saves the number on the account; older profiles kept one on the profile.
    phone: p.user.phone || p.phone,
  });
}

// ───────── Resumes ─────────

export async function addUploadedResume(actor: Actor | null, file: { key: string; contentType: string; size: number; name: string }, name?: string, ats?: Pick<Prisma.ResumeUncheckedCreateInput, "atsScore" | "atsVersion" | "atsCheckedAt"> | null) {
  const { studentId } = requireStudent(actor);
  return db.$transaction(async (tx) => {
    const hasDefault = await tx.resume.count({ where: { studentId, isDefault: true } });
    return tx.resume.create({
      data: { studentId, name: (name?.trim() || file.name).slice(0, 100), fileKey: file.key, mimeType: file.contentType, size: file.size, isDefault: !hasDefault, ...ats },
    });
  });
}

export async function setDefaultResume(actor: Actor | null, resumeId: string) {
  const { studentId } = requireStudent(actor);
  await db.$transaction(async (tx) => {
    const r = await tx.resume.findFirst({ where: { id: resumeId, studentId } });
    if (!r) throw new NotFoundError("Resume");
    await tx.resume.updateMany({ where: { studentId, isDefault: true }, data: { isDefault: false } });
    await tx.resume.update({ where: { id: r.id }, data: { isDefault: true } });
  });
}

export async function deleteResume(actor: Actor | null, resumeId: string) {
  const { studentId } = requireStudent(actor);
  const r = await db.resume.findFirst({ where: { id: resumeId, studentId } });
  if (!r) throw new NotFoundError("Resume");
  const inUse = await db.application.count({ where: { resumeId: r.id, stage: { notIn: ["WITHDRAWN", "REJECTED", "HIRED"] } } });
  if (inUse) throw new AppError(`This resume is attached to ${inUse} active application(s) and can't be deleted`);
  await db.$transaction(async (tx) => {
    await tx.resume.delete({ where: { id: r.id } });
    if (r.isDefault) {
      const next = await tx.resume.findFirst({ where: { studentId }, orderBy: { createdAt: "desc" } });
      if (next) await tx.resume.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
  await storage().remove(r.fileKey).catch((e) => console.error("[storage] remove failed", e));
}

/** Fills a resume with the given details and the student's profile sections. */
/** The profile photo for the templates that show one, if it is a JPEG or PNG; otherwise they show the initials. */
async function resumePhoto(key: string | null) {
  if (!key) return null;
  try {
    const data = await storage().get(key);
    return photoFormat(data) ? { data, url: await assetUrl(key) } : null;
  } catch {
    return null; // a missing file shows the initials rather than failing the resume
  }
}

/** The chosen template, if it is still offered, fits the kind (Classic fits both) and comes with the student's plan. */
async function chosenTemplate(studentId: string, id: string, kind: ResumeKind) {
  const t = (await templatesForStudent(studentId)).find((x) => x.id === id);
  if (!t) throw new AppError("That template is no longer offered. Refresh the page and choose another");
  if (!t.kinds.includes(kind)) throw new AppError(`The ${t.name} template isn't available for a ${RESUME_KINDS.find((k) => k.id === kind)!.name}`);
  if (t.locked) throw new AppError(`The ${t.name} template comes with the ${t.locked.join(" or ")} plan. See Plans to get it`);
  return t;
}
const draw = (content: ResumeData, t: StudentTemplate, kind: ResumeKind) => generateResumePdf(content, t.layout, kind, t);

async function resumeContent(studentId: string, v: z.output<typeof resumeDraftSchema>): Promise<ResumeData> {
  const p = await db.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    include: { educations: { orderBy: { endYear: "desc" } }, experiences: { orderBy: { startDate: "desc" } }, projects: { orderBy: { sortOrder: "asc" } }, certifications: true, achievements: true, user: { select: { avatarKey: true } } },
  });
  const left = new Set(v.exclude);
  const kept = <T extends { id: string }>(on: boolean, items: T[]) => (on ? items.filter((x) => !left.has(x.id)) : []);
  const period = (s?: Date | null, e?: Date | null, cur?: boolean) => [s ? formatDate(s, "MMM yyyy") : null, cur ? "Present" : e ? formatDate(e, "MMM yyyy") : null].filter(Boolean).join(" - ");
  return {
    fullName: v.fullName, headline: p.headline, email: v.email, phone: v.phone, location: v.location, links: v.links, summary: v.summary,
    skills: v.skills.split(",").map((s) => s.trim()).filter(Boolean),
    education: kept(v.includeEducation, p.educations),
    experience: kept(v.includeExperience, p.experiences).map((e) => ({ title: e.title, company: e.company, location: e.location, period: period(e.startDate, e.endDate, e.current), description: v.texts?.[e.id] ?? e.description })),
    projects: kept(v.includeProjects, p.projects.filter(isOnResume)).map((pr) => ({ title: pr.title, description: v.texts?.[pr.id] ?? projectText(pr), skills: pr.skills, links: [pr.githubUrl, pr.liveUrl].filter(Boolean).join("  ") })),
    certifications: kept(v.includeCertifications, p.certifications).map((c) => ({ name: c.name, issuer: c.issuer, year: c.issuedOn ? String(c.issuedOn.getFullYear()) : undefined })),
    achievements: kept(v.includeAchievements, p.achievements),
    photo: await resumePhoto(p.user.avatarKey),
  };
}

/** What the resume builder starts from: the student's profile, laid out in every template. Freshers start on the CV. */
export async function resumeBuilderStart(actor: Actor | null) {
  const { actor: a, studentId } = requireStudent(actor);
  const p = await db.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    select: { phone: true, city: true, state: true, country: true, linkedinUrl: true, githubUrl: true, websiteUrl: true, bio: true, skills: true, fresher: true, experiences: { select: { kind: true } }, user: { select: { phone: true } } },
  });
  const details: ResumeDetails = {
    fullName: a.name,
    email: a.email,
    phone: p.user.phone || p.phone || "",
    location: [p.city, p.state, p.country].filter(Boolean).join(", "),
    links: [p.linkedinUrl, p.githubUrl, p.websiteUrl].filter(Boolean).join(" · "),
    summary: p.bio ?? "",
    skills: p.skills.join(", "),
    includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true,
  };
  const worked = !p.fresher && p.experiences.some((e) => e.kind !== "INTERNSHIP");
  const kind: ResumeKind = worked ? "resume" : "cv";
  const templates = await templatesForStudent(studentId);
  return { details, kind, templates, previews: await layoutAllTemplates(await resumeContent(studentId, resumeDraftSchema.parse(details)), templates) };
}
export type ResumeBuilderStart = Awaited<ReturnType<typeof resumeBuilderStart>>;

/** Create Resume: what the builder starts from, the profile entries it can pick from, and a draft left from last time. */
export async function createResumeStart(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const [start, p, saved] = await Promise.all([
    resumeBuilderStart(actor),
    db.studentProfile.findUniqueOrThrow({
      where: { id: studentId },
      select: { educations: { orderBy: { endYear: "desc" } }, experiences: { orderBy: { startDate: "desc" } }, projects: { orderBy: { sortOrder: "asc" } }, certifications: true, achievements: true },
    }),
    db.resumeDraft.findUnique({ where: { studentId } }),
  ]);
  const parsed = saved && resumeSaveDraftSchema.safeParse(saved);
  const draft = parsed && parsed.success ? { ...parsed.data, previews: await layoutAllTemplates(await resumeContent(studentId, parsed.data.details), start.templates) } : null;
  return { ...start, draft, items: { ...p, projects: p.projects.filter(isOnResume).map((x) => ({ id: x.id, title: x.title, skills: x.skills })) } };
}
export type CreateResumeStart = Awaited<ReturnType<typeof createResumeStart>>;

export async function saveResumeDraft(actor: Actor | null, input: unknown) {
  const { studentId } = requireStudent(actor);
  const v = resumeSaveDraftSchema.parse(input);
  const data = { details: v.details as unknown as Prisma.InputJsonValue, template: v.template, kind: v.kind };
  await db.resumeDraft.upsert({ where: { studentId }, create: { studentId, ...data }, update: data });
}

export async function clearResumeDraft(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  await db.resumeDraft.deleteMany({ where: { studentId } });
}

/** The details a resume was, or would be, made from: the builder's own for one made here, the profile's for an uploaded file. */
async function resumeSource(actor: Actor | null, resume: { source: string; builderData: Prisma.JsonValue }) {
  const { studentId } = requireStudent(actor);
  const start = await resumeBuilderStart(actor);
  const own = resume.source === "BUILDER" ? resumeDownloadSchema.safeParse(resume.builderData) : null;
  if (!own?.success) return { studentId, details: start.details, template: DEFAULT_RESUME_TEMPLATE, kind: start.kind };
  const { template, kind, ...details } = own.data;
  // Its template may since have been taken off the plan.
  const offered = start.templates.some((t) => t.id === template && !t.locked && t.kinds.includes(kind));
  return { studentId, details: details as ResumeDetails, template: offered ? template : DEFAULT_RESUME_TEMPLATE, kind };
}

/** Improve Resume: the texts of a resume that can be reworded, and what it still lacks before a new version can be made. */
export async function resumeTexts(actor: Actor | null, resume: { source: string; builderData: Prisma.JsonValue }) {
  const { studentId, details } = await resumeSource(actor, resume);
  const p = await db.studentProfile.findUniqueOrThrow({
    where: { id: studentId },
    select: { branch: true, degree: true, graduationYear: true, headline: true, preferredRoles: true, projects: { orderBy: { sortOrder: "asc" } }, experiences: { orderBy: { startDate: "desc" } } },
  });
  const left = new Set(details.exclude), wording = details.texts ?? {};
  const check = resumeDetailsSchema.omit({ summary: true }).safeParse(details);
  return {
    summary: details.summary, skills: details.skills.split(",").map((s) => s.trim()).filter(Boolean), role: p.preferredRoles[0] ?? null,
    branch: p.branch ?? p.degree, graduationYear: p.graduationYear,
    items: [
      ...(details.includeProjects ? p.projects.filter((x) => isOnResume(x) && !left.has(x.id)).map((x) => ({ id: x.id, kind: "project" as const, title: x.title, text: wording[x.id] ?? projectText(x) ?? "" })) : []),
      ...(details.includeExperience ? p.experiences.filter((x) => !left.has(x.id)).map((x) => ({ id: x.id, kind: "experience" as const, title: `${x.title}, ${x.company}`, text: wording[x.id] ?? x.description ?? "" })) : []),
    ],
    missing: check.success ? [] : [...new Set(check.error.issues.map((i) => String(i.path[0])))],
  };
}
export type ResumeTexts = Awaited<ReturnType<typeof resumeTexts>>;

/** Saves the wording the student accepted as a new resume. The one it came from stays as it is. */
export async function saveImprovedResume(actor: Actor | null, resumeId: string, input: unknown) {
  const { studentId } = requireStudent(actor);
  const v = improvedResumeSchema.parse(input);
  const r = await db.resume.findFirst({ where: { id: resumeId, studentId } });
  if (!r) throw new NotFoundError("Resume");
  if (!v.summary && !Object.keys(v.texts).length) throw new AppError("Apply at least one suggestion first");
  if ([v.summary ?? "", ...Object.values(v.texts)].some((t) => /\[add\b/i.test(t))) throw new AppError("Replace the text in [brackets] with your own result first");
  const { details, template, kind } = await resumeSource(actor, r);
  return buildResume(actor, { ...details, summary: v.summary ?? details.summary, texts: { ...details.texts, ...v.texts }, template, kind, name: v.name, makeDefault: v.makeDefault });
}

/** Fresh links to one of the student's own resumes. */
export async function resumeLinks(actor: Actor | null, resumeId: string) {
  const { studentId } = requireStudent(actor);
  const r = await db.resume.findFirst({ where: { id: resumeId, studentId } });
  if (!r) throw new NotFoundError("Resume");
  const [view, download] = await Promise.all([privateUrl(r.fileKey), privateUrl(r.fileKey, resumeFileName(r))]);
  return { view, download, pdf: r.mimeType === "application/pdf" };
}

/** The resume laid out in every template. Details may still be missing. */
export async function previewResume(actor: Actor | null, input: z.input<typeof resumeDraftSchema>) {
  const { studentId } = requireStudent(actor);
  return layoutAllTemplates(await resumeContent(studentId, resumeDraftSchema.parse(input)), await templatesForStudent(studentId));
}

/** The PDF of a template, without saving it to the student's resumes. */
export async function downloadResume(actor: Actor | null, input: ResumeDownloadInput) {
  const { studentId } = requireStudent(actor);
  const v = resumeDownloadSchema.parse(input);
  const template = await chosenTemplate(studentId, v.template, v.kind);
  return draw(await resumeContent(studentId, v), template, v.kind);
}

/** Generates the PDF of a template and saves it as one of the student's resumes. */
export async function buildResume(actor: Actor | null, input: ResumeBuilderInput) {
  const { studentId } = requireStudent(actor);
  const v = resumeBuilderSchema.parse(input);
  const template = await chosenTemplate(studentId, v.template, v.kind);
  const pdf = await draw(await resumeContent(studentId, v), template, v.kind);
  const key = `resumes/${studentId}/${Date.now()}-${randomToken(6)}-${slugify(v.name) || "resume"}.pdf`;
  await storage().put(key, pdf, "application/pdf");
  return db.$transaction(async (tx) => {
    const hasDefault = await tx.resume.count({ where: { studentId, isDefault: true } });
    if (v.makeDefault && hasDefault) await tx.resume.updateMany({ where: { studentId, isDefault: true }, data: { isDefault: false } });
    return tx.resume.create({
      data: { studentId, name: v.name, fileKey: key, mimeType: "application/pdf", size: pdf.length, source: "BUILDER", builderData: v as unknown as Prisma.InputJsonValue, isDefault: v.makeDefault || !hasDefault },
    });
  });
}

// ───────── Portfolio ─────────

export async function updatePortfolioSettings(actor: Actor | null, input: { published: boolean; slug: string }) {
  const { studentId } = requireStudent(actor);
  const slug = slugify(input.slug);
  if (slug.length < 3) throw new AppError("Portfolio URL must be at least 3 characters");
  const taken = await db.studentProfile.findFirst({ where: { portfolioSlug: slug, id: { not: studentId } } });
  if (taken) throw new AppError("That portfolio URL is taken");
  await savePortfolio(actor!, studentId, slug, input.published);
  return slug;
}

/** Turns the public page on or off at its current address, or a new one from the student's name if they have none yet. */
export async function setProfilePublic(actor: Actor | null, published: boolean) {
  const { studentId } = requireStudent(actor);
  const p = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { portfolioSlug: true } });
  const slug = p.portfolioSlug || (await portfolioSlug(actor!.name));
  await savePortfolio(actor!, studentId, slug, published);
  return slug;
}

async function savePortfolio(actor: Actor, studentId: string, slug: string, published: boolean) {
  await db.studentProfile.update({ where: { id: studentId }, data: { portfolioSlug: slug, portfolioPublished: published } });
  await activity({ actorId: actor.id, subjectUserId: actor.id, entityType: "StudentProfile", entityId: studentId, action: published ? "portfolio.published" : "portfolio.unpublished", summary: published ? "Published portfolio" : "Unpublished portfolio" });
}

/** Who a public page may be shown for: the student turned it on, and their account is active. */
const publicAt = (slug: string) => ({ portfolioSlug: slug, portfolioPublished: true, user: { status: "ACTIVE" as const } });

/** The public profile (/p/…). Only what the student is told is public: no email, phone, date of birth, gender, address or applications. */
/** What the public profile shows: the student's work, not their contact details, marks or documents. */
const PROJECT_SHOWN = { id: true, title: true, description: true, contribution: true, outcome: true, projectType: true, status: true, imageKey: true, files: true, githubUrl: true, liveUrl: true, skills: true } satisfies Prisma.ProjectSelect;
export const PUBLIC_PROFILE = {
  portfolioSlug: true, headline: true, bio: true, city: true, degree: true, branch: true, collegeName: true, collegeLinkStatus: true,
  skills: true, skillDetails: true, codingProfiles: true, githubUrl: true, linkedinUrl: true, websiteUrl: true,
  user: { select: { name: true, avatarKey: true } },
  college: { select: { name: true } },
  projects: { where: { published: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], select: PROJECT_SHOWN },
  certifications: { orderBy: { issuedOn: "desc" }, select: { id: true, name: true, issuer: true, issuedOn: true, credentialUrl: true } },
  achievements: { orderBy: { date: "desc" }, select: { id: true, title: true, description: true, date: true } },
  experiences: { orderBy: { startDate: "desc" }, select: { id: true, kind: true, title: true, company: true, location: true, startDate: true, endDate: true, current: true } },
  eventRegs: { where: { certificateIssuedAt: { not: null } }, orderBy: { certificateIssuedAt: "desc" }, select: { id: true, certificateIssuedAt: true, event: { select: { title: true, org: { select: { name: true } } } } } },
} satisfies Prisma.StudentProfileSelect;

/** The projects employers see: what the student chose for them or, where they were never asked, what is in the portfolio. */
export const EMPLOYER_PROJECTS = {
  OR: [{ visibleToEmployers: true }, { published: true, OR: [{ visibleToEmployers: null }, { visibleToEmployers: { isSet: false } }] }],
} satisfies Prisma.ProjectWhereInput;
/** The same profile as an employer sees it. */
export const EMPLOYER_PROFILE = { ...PUBLIC_PROFILE, projects: { ...PUBLIC_PROFILE.projects, where: EMPLOYER_PROJECTS } } satisfies Prisma.StudentProfileSelect;
export type PublicProfileData = Prisma.StudentProfileGetPayload<{ select: typeof PUBLIC_PROFILE }>;

export async function getPublicProfile(slug: string) {
  return db.studentProfile.findFirst({ where: publicAt(slug), select: PUBLIC_PROFILE });
}

/**
 * The same profile for an employer the student applied to, whether or not the student published it:
 * the candidate page opens on it. Callers check the employer may see the student.
 */
export async function getApplicantPublicProfile(studentId: string) {
  return db.studentProfile.findUnique({ where: { id: studentId }, select: EMPLOYER_PROFILE });
}

/** The portfolio (/portfolio/…): the student's work in full. On and off together with the public profile. */
export async function getPublicPortfolio(slug: string) {
  const p = await db.studentProfile.findFirst({
    where: publicAt(slug),
    include: {
      user: { select: { name: true, avatarKey: true } },
      college: { select: { name: true } },
      department: { select: { name: true } },
      projects: { where: { published: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] },
      certifications: true,
      achievements: true,
      experiences: { orderBy: { startDate: "desc" } },
      educations: { orderBy: { endYear: "desc" } },
      internships: { where: { status: "COMPLETED" }, orderBy: { completedAt: "desc" } },
    },
  });
  return p;
}

// ───────── Skills (with proficiency) ─────────

export async function updateSkills(actor: Actor | null, input: unknown) {
  const { studentId } = requireStudent(actor);
  const v = skillsSchema.parse(input);
  const seen = new Set<string>();
  const skills = v.skills.filter((x) => !seen.has(x.name.toLowerCase()) && seen.add(x.name.toLowerCase()));
  await db.studentProfile.update({ where: { id: studentId }, data: { skillDetails: { set: skills }, skills: skills.map((x) => x.name) } });
}

// ───────── Documents (transcripts, certificates, mark sheets, ID proof) ─────────

export const DOCUMENT_KINDS: DocumentKind[] = ["TRANSCRIPT", "MARKSHEET", "CERTIFICATE", "ID_PROOF", "OTHER"];

export async function addStudentDocument(actor: Actor | null, kind: DocumentKind, file: { key: string; contentType: string; size: number; name: string }, name?: string) {
  const { actor: a, studentId } = requireStudent(actor);
  if (!DOCUMENT_KINDS.includes(kind)) throw new AppError("Choose a document type");
  if ((await db.studentDocument.count({ where: { studentId } })) >= 30) throw new AppError("You can keep up to 30 documents. Delete some first.");
  const doc = await db.studentDocument.create({ data: { studentId, kind, name: (name?.trim() || file.name).slice(0, 120), fileKey: file.key, mimeType: file.contentType, size: file.size } });
  await audit({ actorId: a.id, action: "student.document_uploaded", entityType: "StudentDocument", entityId: doc.id, meta: { kind } });
  return doc;
}

export async function deleteStudentDocument(actor: Actor | null, id: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const doc = await db.studentDocument.findFirst({ where: { id, studentId } });
  if (!doc) throw new NotFoundError("Document");
  const inUse = await db.application.count({ where: { studentId, documentIds: { has: id }, stage: { notIn: ["WITHDRAWN", "REJECTED", "HIRED"] } } });
  if (inUse) throw new AppError(`This document is attached to ${inUse} active application(s) and can't be deleted`);
  await db.studentDocument.delete({ where: { id } });
  await storage().remove(doc.fileKey).catch((e) => console.error("[storage] remove failed", e));
  await audit({ actorId: a.id, action: "student.document_deleted", entityType: "StudentDocument", entityId: id });
}

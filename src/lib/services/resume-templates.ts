import { z } from "zod";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { audit } from "../audit";
import type { Actor } from "../auth/actor";
import { requireSuperAdmin } from "../auth/guards";
import { confirmPassword } from "../auth/confirm-password";
import { layoutResume } from "../resume-pdf";
import { SAMPLE_RESUME } from "../resume-sample";
import {
  DEFAULT_RESUME_TEMPLATE, DEFAULT_TEMPLATE_ROWS, LAYOUT_COLORS, MAX_TEMPLATES, RESUME_TEMPLATE_IDS, layoutInfo, resumeTemplateSchema, templateColorsSchema,
  type ResumeTemplateId, type ResumeTemplateInput, type ResumeTemplateRow, type StudentTemplate,
} from "../resume-templates";
import { listPlans, studentPlan } from "./plans";

/** Every template, in order. Until a Super Admin changes one, the built-in ones. */
export async function listTemplates(): Promise<ResumeTemplateRow[]> {
  const rows = await db.resumeTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  if (!rows.length) return [...DEFAULT_TEMPLATE_ROWS];
  // A layout removed from the code can't be drawn any more.
  return rows.flatMap((r) => (RESUME_TEMPLATE_IDS.includes(r.layout as ResumeTemplateId) ? [{ ...r, layout: r.layout as ResumeTemplateId }] : []));
}

/** The first change stores the built-in ones, so there is something to change. */
async function ensureTemplates() {
  if (await db.resumeTemplate.count()) return;
  await db.$transaction(DEFAULT_TEMPLATE_ROWS.map((data) => db.resumeTemplate.create({ data })));
}

async function storedTemplate(id: string) {
  await ensureTemplates();
  const t = await db.resumeTemplate.findUnique({ where: { id } });
  if (!t) throw new NotFoundError("Template");
  return t;
}

/** What a student sees in the builder. A template of another plan is there but locked; one that no plan on sale has is left out. */
export async function templatesForStudent(studentId: string): Promise<StudentTemplate[]> {
  const [rows, { plans, planId }] = await Promise.all([listTemplates(), studentPlan(studentId)]);
  return rows.filter((t) => t.active).flatMap((t) => {
    const mine = t.everyPlan || t.planIds.includes(planId);
    const sold = plans.filter((p) => p.active && t.planIds.includes(p.id)).map((p) => p.name);
    if (!mine && !sold.length) return [];
    const { kinds, photo } = layoutInfo(t.layout);
    return [{ id: t.id, layout: t.layout, name: t.name, description: t.description, color: t.color, bandColor: t.bandColor, kinds, photo, locked: mine ? null : sold }];
  });
}

/** How many templates each student plan comes with, for the plan cards. */
export async function templateCounts(planIds: string[]): Promise<Record<string, number>> {
  const shown = (await listTemplates()).filter((t) => t.active);
  return Object.fromEntries(planIds.map((id) => [id, shown.filter((t) => t.everyPlan || t.planIds.includes(id)).length]));
}

// ───────── Super Admin ─────────

export async function templatesForAdmin(actor: Actor | null) {
  requireSuperAdmin(actor);
  const [rows, plans] = await Promise.all([listTemplates(), listPlans()]);
  const templates = await Promise.all(rows.map(async (t) => ({ ...t, preview: await layoutResume(SAMPLE_RESUME, t.layout, layoutInfo(t.layout).kinds[0], t) })));
  return { templates, plans: plans.filter((p) => p.audience === "STUDENT").map((p) => ({ id: p.id, name: p.name, active: p.active })) };
}

/** The sample resume in a layout and colours, before they are saved. */
export async function previewTemplate(actor: Actor | null, input: z.input<typeof templateColorsSchema>) {
  requireSuperAdmin(actor);
  const v = templateColorsSchema.parse(input);
  return layoutResume(SAMPLE_RESUME, v.layout, layoutInfo(v.layout).kinds[0], v);
}

/** Adds a template, or changes one. Classic stays on, for everyone: the builder starts on it. */
export async function saveTemplate(actor: Actor | null, id: string | null, input: ResumeTemplateInput) {
  const admin = requireSuperAdmin(actor);
  const before = id ? await storedTemplate(id) : null;
  const fixed = before?.id === DEFAULT_RESUME_TEMPLATE;
  const v = resumeTemplateSchema.parse(fixed ? { ...input, layout: "classic", everyPlan: true, planIds: [] } : input);
  const own = LAYOUT_COLORS[v.layout];
  const known = new Set((await listPlans()).filter((p) => p.audience === "STUDENT").map((p) => p.id));
  const planIds = v.everyPlan ? [] : v.planIds.filter((p) => known.has(p));
  if (!v.everyPlan && !planIds.length) throw new AppError("Those plans no longer exist. Refresh the page and choose again");
  // The layout's own colours aren't stored, so they are drawn exactly as designed.
  const data = { layout: v.layout, name: v.name, description: v.description, color: v.color === own.color ? null : v.color, bandColor: !own.band || v.bandColor === own.band ? null : v.bandColor, everyPlan: v.everyPlan, planIds };
  if (!before) {
    await ensureTemplates();
    if (await db.resumeTemplate.count() >= MAX_TEMPLATES) throw new AppError(`There are ${MAX_TEMPLATES} templates already. Delete one first`);
  }
  const last = before ? null : await db.resumeTemplate.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const saved = before ? await db.resumeTemplate.update({ where: { id: before.id }, data }) : await db.resumeTemplate.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  await audit({ actorId: admin.id, action: before ? "resume_template.updated" : "resume_template.created", entityType: "ResumeTemplate", entityId: saved.id, meta: { name: saved.name, layout: saved.layout } });
  return saved;
}

export async function setTemplateActive(actor: Actor | null, id: string, active: boolean) {
  const admin = requireSuperAdmin(actor);
  const t = await storedTemplate(id);
  if (id === DEFAULT_RESUME_TEMPLATE && !active) throw new AppError("The resume builder starts on this template, so it can't be hidden");
  if (active && !t.everyPlan && !t.planIds.length) throw new AppError("No plan has this template. Edit it and choose its plans first");
  await db.resumeTemplate.update({ where: { id }, data: { active } });
  await audit({ actorId: admin.id, action: active ? "resume_template.shown" : "resume_template.hidden", entityType: "ResumeTemplate", entityId: id, meta: { name: t.name } });
}

/** Resumes already saved with it are PDFs, so they stay. */
export async function deleteTemplate(actor: Actor | null, id: string, password: string) {
  const admin = requireSuperAdmin(actor);
  await confirmPassword(admin, password);
  const t = await storedTemplate(id);
  if (id === DEFAULT_RESUME_TEMPLATE) throw new AppError("The resume builder starts on this template, so it can't be deleted");
  await db.resumeTemplate.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "resume_template.deleted", entityType: "ResumeTemplate", entityId: id, meta: { name: t.name, layout: t.layout } });
}

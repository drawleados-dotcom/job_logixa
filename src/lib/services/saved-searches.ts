import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { AppError, NotFoundError } from "../errors";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";

/** Job-search filters a student can save and re-run (requirement 10.3). */
const KEYS = ["q", "company", "location", "department", "skills", "experience", "salaryMin", "stipendMin", "type", "mode", "sort", "closingWithin", "degree", "eligibleOnly"] as const;

export function cleanQuery(raw: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const k of KEYS) {
    const v = raw[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 100);
  }
  return out;
}

export async function listSavedSearches(actor: Actor | null) {
  const { actor: a } = requireStudent(actor);
  return db.savedSearch.findMany({ where: { userId: a.id }, orderBy: { createdAt: "desc" } });
}

export async function saveSearch(actor: Actor | null, name: string, raw: Record<string, unknown>) {
  const { actor: a } = requireStudent(actor);
  const query = cleanQuery(raw);
  const label = name.trim().slice(0, 60);
  if (!label) throw new AppError("Name this search");
  if (!Object.keys(query).length) throw new AppError("Set at least one filter before saving the search");
  if ((await db.savedSearch.count({ where: { userId: a.id } })) >= 20) throw new AppError("You can save up to 20 searches");
  return db.savedSearch.create({ data: { userId: a.id, name: label, query: query as Prisma.InputJsonValue } });
}

export async function deleteSavedSearch(actor: Actor | null, id: string) {
  const { actor: a } = requireStudent(actor);
  const r = await db.savedSearch.deleteMany({ where: { id, userId: a.id } });
  if (!r.count) throw new NotFoundError("Saved search");
}

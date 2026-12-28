import { db } from "../db";
import { searchPlaces } from "../places";
import { publicJobWhere } from "./public-jobs";

/**
 * Type-ahead for the header job search: roles, companies and skills (keyword box), and places
 * (location box). Built only from public open jobs (the same ones anonymous visitors can see),
 * plus a list of common roles and the world city list, so nothing private leaks. For one kind (Explore jobs or
 * Internships) it is only what an open job, or an open internship, has: nothing from the other page or the lists.
 */

export type SuggestKind = "role" | "company" | "skill" | "remote" | "city";
export type Suggestion = { label: string; kind: SuggestKind; /** Open jobs that match it (0 when none yet). */ count: number; sub?: string };

/** Common roles, so suggestions work before many jobs are posted. */
const COMMON_ROLES = [
  "Software Engineer", "Software Developer", "Full Stack Developer", "Frontend Developer", "Backend Developer", "Web Developer",
  "Mobile App Developer", "Android Developer", "iOS Developer", "Java Developer", "Python Developer", "React Developer", "Node.js Developer",
  "DevOps Engineer", "Cloud Engineer", "Site Reliability Engineer", "QA Engineer", "Test Automation Engineer", "Data Analyst", "Data Scientist",
  "Data Engineer", "Machine Learning Engineer", "AI Engineer", "Business Analyst", "Product Manager", "Project Manager", "UI/UX Designer",
  "Graphic Designer", "Cyber Security Analyst", "Network Engineer", "System Administrator", "Database Administrator", "Embedded Engineer",
  "Electrical Engineer", "Mechanical Engineer", "Civil Engineer", "Electronics Engineer", "Design Engineer", "Production Engineer",
  "Quality Engineer", "Sales Executive", "Business Development Executive", "Marketing Executive", "Digital Marketing Executive",
  "Content Writer", "HR Executive", "Recruiter", "Accountant", "Financial Analyst", "Customer Support Executive", "Operations Executive",
  "Technical Support Engineer", "Graduate Engineer Trainee", "Management Trainee", "Teaching Assistant",
];

type Index = { roles: Map<string, Suggestion>; companies: Map<string, Suggestion>; skills: Map<string, Suggestion>; locations: Map<string, Suggestion> };
const TTL_MS = 5 * 60_000;
export type JobKind = "jobs" | "internships";
type Indexes = Record<JobKind | "all", Index>;
let cached: { at: number; index: Promise<Indexes> } | null = null;

function bump(map: Map<string, Suggestion>, label: string, kind: SuggestKind) {
  const clean = label.trim().replace(/\s+/g, " ");
  if (!clean || clean.length > 80) return;
  const key = clean.toLowerCase();
  const s = map.get(key);
  if (s) s.count++;
  else map.set(key, { label: clean, kind, count: 1 });
}

function indexOf(jobs: { title: string; skills: string[]; location: string; workMode: string; org: { name: string } }[]): Index {
  const index: Index = { roles: new Map(), companies: new Map(), skills: new Map(), locations: new Map() };
  for (const j of jobs) {
    bump(index.roles, j.title, "role");
    bump(index.companies, j.org.name, "company");
    for (const s of new Set(j.skills.map((x) => x.trim()))) bump(index.skills, s, "skill");
    if (j.workMode === "REMOTE" || /^remote$/i.test(j.location.trim())) bump(index.locations, "Remote", "remote");
    else for (const part of j.location.split(/[,/|;]| or /i)) bump(index.locations, part, "city");
  }
  return index;
}

async function buildIndex(): Promise<Indexes> {
  const [jobs, companies] = await Promise.all([
    db.job.findMany({ where: publicJobWhere(), select: { title: true, employmentType: true, skills: true, location: true, workMode: true, org: { select: { name: true } } }, take: 5000 }),
    db.organization.findMany({ where: { type: "COMPANY", status: "VERIFIED" }, select: { name: true }, orderBy: { name: "asc" }, take: 5000 }),
  ]);
  const index = indexOf(jobs);
  // Include verified employers even if they do not currently have a public job posting.
  for (const c of companies) {
    const key = c.name.trim().replace(/\s+/g, " ").toLowerCase();
    if (key && !index.companies.has(key)) index.companies.set(key, { label: c.name.trim().replace(/\s+/g, " "), kind: "company", count: 0 });
  }
  for (const r of COMMON_ROLES) if (!index.roles.has(r.toLowerCase())) index.roles.set(r.toLowerCase(), { label: r, kind: "role", count: 0 });
  return { all: index, jobs: indexOf(jobs.filter((j) => j.employmentType !== "INTERNSHIP")), internships: indexOf(jobs.filter((j) => j.employmentType === "INTERNSHIP")) };
}

function getIndex() {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    const index = buildIndex();
    cached = { at: Date.now(), index };
    index.catch(() => { cached = null; });
  }
  return cached.index;
}

/** 0: starts with the query, 1: a word starts with it, 2: contains it, -1: no match. */
function rank(label: string, q: string) {
  const l = label.toLowerCase();
  if (l.startsWith(q)) return 0;
  if (l.split(/[\s/\-.,()&]+/).some((w) => w.startsWith(q))) return 1;
  return l.includes(q) ? 2 : -1;
}

function match(items: Iterable<Suggestion>, q: string, take: number) {
  return [...items]
    .map((s) => ({ s, r: rank(s.label, q) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || b.s.count - a.s.count || a.s.label.length - b.s.label.length)
    .slice(0, take)
    .map((x) => x.s);
}

const byCount = (items: Iterable<Suggestion>, take: number) => [...items].filter((s) => s.count > 0).sort((a, b) => b.count - a.count).slice(0, take);

/** Keyword box: roles first, then companies and skills. Empty query: the roles with the most open jobs. */
export async function suggestKeywords(raw: string, limit = 8, kind?: JobKind): Promise<Suggestion[]> {
  const q = raw.trim().toLowerCase().slice(0, 80);
  const { roles, companies, skills } = (await getIndex())[kind ?? "all"];
  if (!q) {
    const top = byCount(roles.values(), limit);
    return top.length || kind ? top : COMMON_ROLES.slice(0, limit).map((label) => ({ label, kind: "role" as const, count: 0 }));
  }
  const r = match(roles.values(), q, limit);
  const c = match(companies.values(), q, 3);
  const s = match(skills.values(), q, 3);
  // Keep room for a company or skill when they match, so a role list can't hide them.
  const roleRoom = Math.max(limit - c.length - s.length, Math.min(r.length, 4));
  return [...r.slice(0, roleRoom), ...c, ...s].slice(0, limit);
}

/** Verified company names for profile experience entries; free text remains valid in the form. */
export async function suggestCompanies(raw: string, limit = 8): Promise<Suggestion[]> {
  const q = raw.trim().toLowerCase().slice(0, 80);
  if (q.length < 1) return [];
  return match((await getIndex()).all.companies.values(), q, limit);
}

/** Location box: Remote and places with open jobs first, then world cities. Empty query: places with the most open jobs. */
export async function suggestLocations(raw: string, limit = 8, kind?: JobKind): Promise<Suggestion[]> {
  const q = raw.trim().toLowerCase().slice(0, 80);
  const { locations } = (await getIndex())[kind ?? "all"];
  const known = locations.get("remote");
  const remote: Suggestion[] = known ? [known] : kind ? [] : [{ label: "Remote", kind: "remote", count: 0 }];
  if (!q) return [...remote, ...byCount([...locations.values()].filter((s) => s.kind === "city"), limit - 1)];
  const withJobs = match([...remote, ...[...locations.values()].filter((s) => s.kind === "city")], q, 4);
  const seen = new Set(withJobs.map((s) => s.label.toLowerCase()));
  const world = kind || q.length < 2 ? [] : searchPlaces("city", q, { limit: limit + 4, preferCountry: "IN" })
    .filter((p) => !seen.has(p.name.toLowerCase()) && (seen.add(p.name.toLowerCase()), true))
    .map((p): Suggestion => ({ label: p.name, kind: "city", count: 0, sub: [p.state, p.country].filter(Boolean).join(", ").trim() }));
  // A place with open jobs gets its state / country from the world list when the names match.
  for (const s of withJobs) {
    if (s.kind !== "city" || s.sub) continue;
    const p = searchPlaces("city", s.label, { limit: 1, preferCountry: "IN" })[0];
    if (p && p.name.toLowerCase() === s.label.toLowerCase()) s.sub = [p.state, p.country].filter(Boolean).join(", ").trim();
  }
  return [...withJobs, ...world].slice(0, limit);
}

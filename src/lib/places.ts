import "server-only";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { universitiesOnly } from "./university-parts";

/**
 * Search over the world place lists in data/places (built by scripts/build-places.mjs):
 * every city / town of 1,000+ people (GeoNames) and ~95,000 colleges and universities with their
 * city (Wikidata, Hipo). Loaded into memory on first use; one search scans a few MB with indexOf,
 * which takes a few milliseconds.
 */
export type PlaceKind = "city" | "college" | "university";
export type Place = { name: string; city: string | null; state: string | null; country: string; cc: string; label: string };

const DIR = path.join(process.cwd(), "data", "places");

/** Lower-case Latin letters and digits, single spaces (accents and punctuation dropped). */
export function normalizePlace(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

type Index = {
  rows: string[][];
  /** "|name|other name|…\n" per row: a match right after "|" starts a name, after " " starts a word. */
  keys: string;
  starts: Int32Array;
};

let countries: Map<string, string> | null = null;
const indexes: Partial<Record<PlaceKind, Index>> = {};

function loadCountries() {
  countries ??= new Map(
    fs.readFileSync(path.join(DIR, "countries.tsv"), "utf8").split(/\r?\n/).filter(Boolean).map((l) => l.split("\t") as [string, string]),
  );
  return countries;
}

export function listCountries() {
  return [...loadCountries()].map(([cc, name]) => ({ cc, name }));
}

function load(kind: PlaceKind): Index {
  const cached = indexes[kind];
  if (cached) return cached;
  let rows: string[][];
  if (kind === "university") rows = universitiesOnly(load("college").rows, normalizePlace);
  else {
    const text = zlib.gunzipSync(fs.readFileSync(path.join(DIR, kind === "city" ? "cities.tsv.gz" : "colleges.tsv.gz"))).toString("utf8");
    rows = text.split(/\r?\n/).filter(Boolean).map((l) => l.split("\t"));
  }
  const starts = new Int32Array(rows.length);
  let keys = "";
  const parts: string[] = [];
  let offset = 0;
  rows.forEach((r, i) => {
    // Cities: name + other spellings; colleges: name only.
    const names = kind === "city" ? [r[0]!, ...(r[1] ? r[1].split(";") : [])] : [r[0]!];
    const line = "|" + names.map(normalizePlace).join("|") + "\n";
    starts[i] = offset;
    offset += line.length;
    parts.push(line);
  });
  keys = parts.join("");
  return (indexes[kind] = { rows, keys, starts });
}

function rowAt(index: Index, pos: number) {
  let lo = 0, hi = index.starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (index.starts[mid]! <= pos) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/**
 * Row numbers whose names contain `needle`, ranked: 0 start of the main name, 1 start of another
 * spelling, 2 start of a word, 3 anywhere.
 */
function scan(index: Index, needle: string, accept: (row: number) => boolean, max: number) {
  const found = new Map<number, number>();
  for (const [rank, prefix] of [[0, "|"], [2, " "], [3, ""]] as const) {
    const n = prefix + needle;
    for (let pos = index.keys.indexOf(n); pos !== -1 && found.size < max; pos = index.keys.indexOf(n, pos + 1)) {
      const row = rowAt(index, pos);
      if (!found.has(row) && accept(row)) found.set(row, rank === 0 && pos !== index.starts[row] ? 1 : rank);
    }
    if (found.size >= max) break;
  }
  return found;
}

/**
 * Up to `limit` places matching `query` (2+ characters). Several words narrow it down by city,
 * state or country too ("psg coimbatore", "salem tamil nadu"). Colleges in `preferCountry` come
 * first; cities are ordered by population.
 */
export function searchPlaces(kind: PlaceKind, query: string, { limit = 8, preferCountry }: { limit?: number; preferCountry?: string } = {}): Place[] {
  const q = normalizePlace(query);
  if (q.length < 2) return [];
  const names = loadCountries();
  const index = load(kind);
  const words = q.split(" ");
  const full = (row: number) => normalizePlace(index.rows[row]!.join(" ") + " " + (names.get(index.rows[row]![kind === "city" ? 3 : 2]!) ?? ""));
  const accept = (row: number) => {
    if (words.length === 1) return true;
    const text = full(row);
    return words.every((w) => text.includes(w));
  };
  // Cities are stored most populous first, so the first matches are the ones people mean.
  const max = kind === "city" ? limit * 8 : 4000;
  let found = scan(index, q, accept, max);
  if (words.length > 1 && found.size < limit) {
    // The words may be spread over name and city ("anna university chennai").
    const more = scan(index, words.reduce((a, b) => (b.length > a.length ? b : a)), accept, max);
    found = new Map([...found, ...[...more].filter(([row]) => !found.has(row)).map(([row, rank]) => [row, rank + 4] as [number, number])]);
  }
  const prefer = preferCountry?.toUpperCase();
  const ccCol = kind === "city" ? 3 : 2;
  const ranked = [...found].sort(([ra, a], [rb, b]) => {
    if (a !== b) return a - b;
    const x = index.rows[ra]!, y = index.rows[rb]!;
    const home = Number(y[ccCol] === prefer) - Number(x[ccCol] === prefer);
    if (kind === "city") return home || ra - rb;
    return home || Number(!!y[1]) - Number(!!x[1]) || x[0]!.length - y[0]!.length;
  });
  return ranked.slice(0, limit).map(([row]) => {
    const r = index.rows[row]!;
    if (kind === "city") {
      const [name, , state, cc] = r as [string, string, string, string];
      const country = names.get(cc) ?? cc;
      return { name, city: name, state: state || null, country, cc, label: [name, state, country].filter(Boolean).join(", ") };
    }
    const [name, city, cc] = r as [string, string, string];
    const country = names.get(cc) ?? cc;
    return { name, city: city || null, state: null, country, cc, label: `${name} — ${[city, country].filter(Boolean).join(", ")}` };
  });
}

/** Whether `name` is a college or university in the world list, spelled the same way (case, accents and punctuation aside). */
export function isListedInstitution(name: string) {
  const key = normalizePlace(name);
  if (!key) return false;
  return (["college", "university"] as const).some((kind) => load(kind).keys.includes(`|${key}\n`));
}

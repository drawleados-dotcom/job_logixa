// Builds the place lists behind the city / college / university pickers (data/places/*):
//
//   countries.tsv       ISO code → country name
//   cities.tsv.gz       every populated place of 1,000+ people: name, other names, state, country
//                       (most populous first)
//   colleges.tsv.gz     universities and colleges worldwide: name, city, country, university flag
//
// Sources (download them first, each into its own folder):
//   GeoNames   https://download.geonames.org/export/dump/  cities1000.zip (unzipped), admin1CodesASCII.txt,
//              countryInfo.txt — CC BY 4.0, credited in the site footer
//   Wikidata   higher-education institutions (Q38723 and subclasses) with the place they're located in
//              (P131), one CSV per country (columns item,name,city) — CC0
//   Hipo       https://github.com/Hipo/university-domains-list world_universities_and_domains.json — MIT
//
//   node scripts/build-places.mjs --geonames <dir> --wikidata <dir of CSVs> --hipo <json> [--out data/places]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []));
for (const k of ["geonames", "wikidata", "hipo"]) if (!args[k]) throw new Error(`missing --${k}`);
const out = args.out ?? "data/places";
fs.mkdirSync(out, { recursive: true });

const clean = (s) => String(s ?? "").replace(/[\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();

// ---------- countries ----------
const countries = new Map();
for (const line of fs.readFileSync(path.join(args.geonames, "countryInfo.txt"), "utf8").split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const f = line.split("\t");
  if (f[0] && f[4]) countries.set(f[0], clean(f[4]));
}
fs.writeFileSync(path.join(out, "countries.tsv"), [...countries].sort((a, b) => a[1].localeCompare(b[1])).map(([cc, n]) => `${cc}\t${n}`).join("\n") + "\n");

// ---------- cities ----------
const admin1 = new Map();
for (const line of fs.readFileSync(path.join(args.geonames, "admin1CodesASCII.txt"), "utf8").split("\n")) {
  const f = line.split("\t");
  if (f[0] && f[1]) admin1.set(f[0], clean(f[1]));
}
// Sections of a city, and historical, abandoned or destroyed places, are left out.
const SKIP = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);
// Title-case Latin spellings only (skips airport codes and transliterations with apostrophes).
const ASCII_NAME = /^[A-Z][a-z]{3,}( [A-Z][a-z]+)?$/;
const best = new Map();
for (const line of fs.readFileSync(path.join(args.geonames, "cities1000.txt"), "utf8").split("\n")) {
  const f = line.split("\t");
  if (f.length < 15 || SKIP.has(f[7])) continue;
  const name = clean(f[1]), ascii = clean(f[2]), cc = f[8], pop = Number(f[14]) || 0;
  const state = admin1.get(`${cc}.${f[10]}`) ?? "";
  if (!name || !countries.has(cc)) continue;
  // Other spellings people type (Bangalore for Bengaluru, Bombay for Mumbai) for larger places.
  const other = new Set(ascii && ascii !== name ? [ascii] : []);
  if (pop >= 200_000) {
    for (const alt of (f[3] ?? "").split(",")) {
      const a = alt.trim();
      if (ASCII_NAME.test(a) && a.toLowerCase() !== name.toLowerCase() && other.size < 40) other.add(a);
    }
  }
  const key = `${name.toLowerCase()}|${state}|${cc}`;
  const prev = best.get(key);
  if (!prev || prev.pop < pop) best.set(key, { name, other: [...other].join(";"), state, cc, pop });
}
const cities = [...best.values()].sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));
fs.writeFileSync(path.join(out, "cities.tsv.gz"), zlib.gzipSync(cities.map((c) => `${c.name}\t${c.other}\t${c.state}\t${c.cc}`).join("\n") + "\n", { level: 9 }));
console.log(`cities: ${cities.length}`);

// ---------- colleges & universities ----------
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const UNIVERSITY = /universit|universidad|universidade|universitat|vidyapeeth|vidyapith|vishwavidyalaya|viswavidyalaya|vishwa vidyalaya|deemed to be|institute of technology|institute of science|\biit\b|\bnit\b|\biiit\b|polytechnic university/i;
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const institutions = new Map();
function add(name, city, cc, university) {
  name = clean(name); city = clean(city);
  if (name.length < 3 || /^Q\d+$/.test(name) || !countries.has(cc)) return;
  // A city named after the country (e.g. "Singapore") or the institution itself adds nothing.
  if (city && (city === countries.get(cc) || norm(city) === norm(name))) city = "";
  const key = `${norm(name)}|${cc}`;
  const prev = institutions.get(key);
  if (prev) { if (!prev.city && city) prev.city = city; prev.university ||= university; return; }
  institutions.set(key, { name, city, cc, university: university || UNIVERSITY.test(name) });
}
for (const file of fs.readdirSync(args.wikidata).filter((f) => f.endsWith(".csv"))) {
  const cc = path.basename(file, ".csv");
  const rows = parseCsv(fs.readFileSync(path.join(args.wikidata, file), "utf8")).slice(1);
  for (const [, name, city] of rows) add(name, city, cc, false);
}
for (const u of JSON.parse(fs.readFileSync(args.hipo, "utf8"))) add(u.name, "", u.alpha_two_code, true);
const colleges = [...institutions.values()].sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(out, "colleges.tsv.gz"), zlib.gzipSync(colleges.map((c) => `${c.name}\t${c.city}\t${c.cc}\t${c.university ? 1 : 0}`).join("\n") + "\n", { level: 9 }));
console.log(`colleges: ${colleges.length} (${colleges.filter((c) => c.university).length} universities, ${colleges.filter((c) => c.city).length} with a city)`);

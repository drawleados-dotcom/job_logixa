import {
  ACRONYM_STOPLIST, ACTION_VERBS, BUZZWORDS, ING_TO_PAST, IRREGULAR_PAST, MISSPELLINGS, PERSONAL_DETAILS, PLACES, PRESENT_VERBS, SECTION_HEADINGS, SKILLS, TECH_CASING, WEAK_PHRASES,
} from "./dictionaries";
import { whyNotResume } from "./resume-check";
import { scoreLabel } from "./score";
import type { AtsCheck, AtsReport, BulletRewrite, CategoryKey, CheckStatus, ExtractedResume, GrammarIssue, IssueType, JobMatch, KeywordResult } from "./types";

/**
 * ATS resume checker. Everything here is deterministic and runs on the extracted text, so it works
 * without any external service: parsing and layout, contact details, sections, content and impact,
 * grammar and spelling, and (when a job is given) keyword match against the job description.
 */

export type JobInput = {
  id?: string;
  title: string;
  company?: string;
  /** Title, description, responsibilities and eligibility, or a pasted job description. */
  text: string;
  skills?: string[];
  preferredSkills?: string[];
  eligibleDegrees?: string[];
  experienceMin?: number;
};

const MAX_TEXT = 40_000;

// ───────── text helpers ─────────

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordList = (s: string) => s.match(/[A-Za-z0-9][A-Za-z0-9+#.'’-]*/g) ?? [];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const KEYBOARD_MASH = /qwerty|asdfgh|zxcvbn|qazwsx|poiuyt|lkjhgfd|mnbvcxz/gi;

function repeatedLongPhraseCount(text: string) {
  const words = wordList(text).map((word) => word.toLowerCase());
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (let i = 0; i <= words.length - 10; i++) {
    const phraseWords = words.slice(i, i + 10);
    if (new Set(phraseWords).size < 6) continue;
    const phrase = phraseWords.join(" ");
    if (seen.has(phrase)) repeated.add(phrase);
    else seen.add(phrase);
  }
  return repeated.size;
}

function looksLikeNonsenseWord(word: string) {
  const letters = word.toLowerCase().replace(/[^a-z]/g, "");
  if (letters.length < 12) return false;
  const vowels = (letters.match(/[aeiou]/g) ?? []).length;
  return vowels / letters.length < 0.18;
}
const quote = (list: string[], max = 4) => list.slice(0, max).map((s) => `“${s}”`).join(", ") + (list.length > max ? ` and ${list.length - max} more` : "");
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const DATE_LIKE = /\b(19|20)\d{2}\b|\bpresent\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(19|20)?\d{2}\b/i;

/** Cleans extraction artefacts: ligatures, odd spaces, and the many bullet glyphs (all become "• "). */
export function normalizeText(raw: string) {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[    ]/g, " ")
    .replace(/ﬀ/g, "ff").replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl").replace(/ﬃ/g, "ffi").replace(/ﬄ/g, "ffl")
    .replace(/[​-‍﻿­]/g, "")
    .replace(/^[ \t]*(?:[▪●◦•‣⁃■□➢➤►▸∙·✓✔○❖]|[-*–—](?=[ \t])|o(?=[ \t]+[A-Z]))[ \t]*/gm, "• ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const URL_I = /\b(?:https?:\/\/|www\.)[^\s|,;()<>]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi;
const BARE_DOMAIN = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|io|dev|org|net|app|me|co|ai|tech|xyz|site|page|vercel\.app|github\.io)\b(?:\/[^\s|,;()<>]*)?/g;
/** Same text with URLs and emails blanked out (offsets unchanged), so they aren't spell-checked or keyword-matched. */
export function maskLinks(text: string) {
  const blank = (m: string) => " ".repeat(m.length);
  return text.replace(URL_I, blank).replace(BARE_DOMAIN, blank);
}

/** Regex for a keyword alias. A leading "=" makes it case-sensitive (React, Go, REST…); spaces also match hyphens. */
export function aliasRegex(alias: string) {
  const cs = alias.startsWith("=");
  const body = esc(cs ? alias.slice(1) : alias).replace(/[\s-]+/g, "[\\s-]*");
  return new RegExp(`(?<![A-Za-z0-9.])${body}(?![A-Za-z0-9+#])`, cs ? "g" : "gi");
}
const countAliases = (text: string, aliases: string[]) => aliases.reduce((n, a) => n + (text.match(aliasRegex(a))?.length ?? 0), 0);

// ───────── sections ─────────

const HEADING_KEY = new Map<string, string>();
for (const [key, { names }] of Object.entries(SECTION_HEADINGS)) for (const n of names) HEADING_KEY.set(n, key);
const normHeading = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
const isUpper = (s: string) => /[A-Z]/.test(s) && s === s.toUpperCase();

/** "E D U C A T I O N", as design tools set headings → "EDUCATION". Words are set apart by two or more spaces. */
const joinSpacedLetters = (s: string) => (/^\s*(?:[A-Za-z&] ){3,}[A-Za-z]/.test(s) && !/[A-Za-z]{2}/.test(s) ? s.trim().split(/\s{2,}/).map((w) => w.replace(/ /g, "")).join(" ") : s);

/** The section a line opens, if it is a heading. `inline` is content after "Skills: …" on the same line. */
export function matchHeading(line: string): { key: string; inline?: string } | null {
  const raw = joinSpacedLetters(line.replace(/^[•\s]+/, "")).replace(/\s+/g, " ").trim();
  if (raw.length < 3 || raw.length > 60) return null;
  const n = normHeading(raw);
  const exact = HEADING_KEY.get(n);
  if (exact && wordList(raw).length <= 6) return { key: exact };
  const colon = raw.match(/^([A-Za-z][A-Za-z &/]{2,40}?)\s*[:|]\s*(\S.*)$/);
  if (colon) {
    const key = HEADING_KEY.get(normHeading(colon[1]!));
    if (key && key !== "activities") return { key, inline: colon[2] };
  }
  // "TECHNICAL SKILLS & TOOLS", "Projects (Academic):" — only for lines styled as headings
  if ((isUpper(raw) || raw.endsWith(":")) && n && n.split(" ").length <= 5) {
    const ws = n.split(" ");
    for (let k = ws.length - 1; k >= 1; k--) { const key = HEADING_KEY.get(ws.slice(0, k).join(" ")); if (key) return { key }; }
    for (let k = 1; k < ws.length; k++) { const key = HEADING_KEY.get(ws.slice(k).join(" ")); if (key) return { key }; }
  }
  return null;
}

type Section = { key: string; heading: string; line: number; end: number; inline?: string };

function findSections(lines: string[]) {
  const found: Section[] = [];
  lines.forEach((line, i) => {
    const h = matchHeading(line);
    if (h) found.push({ key: h.key, heading: line.trim().replace(/^•\s*/, ""), line: i, end: lines.length, inline: h.inline });
  });
  // Lines styled like the recognised headings (ALL CAPS) but with a name an ATS won't know.
  const upperHeadings = found.filter((s) => !s.inline && isUpper(s.heading)).length;
  const unknown: Section[] = [];
  if (upperHeadings >= 2) {
    lines.forEach((line, i) => {
      const t = line.trim();
      if (i < 2 || found.some((s) => s.line === i) || !/^[A-Z][A-Z &/]{3,30}$/.test(t) || t.split(/\s+/).length > 3) return;
      if (!lines.slice(i + 1).some((l) => l.trim())) return;
      unknown.push({ key: "other", heading: t, line: i, end: lines.length });
    });
  }
  const all = [...found, ...unknown].sort((a, b) => a.line - b.line);
  all.forEach((s, i) => { s.end = all[i + 1]?.line ?? lines.length; });
  return { sections: all.filter((s) => s.key !== "other"), unknown: unknown.map((s) => s.heading).slice(0, 5) };
}

// ───────── contact ─────────

function detectContact(lines: string[], text: string, header: string, links: string[]) {
  const all = `${text}\n${header}`;
  const email = all.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0];
  const phone = [...all.matchAll(/\+?\d[\d\s().-]{8,18}\d/g)].map((m) => m[0].trim()).find((p) => {
    const digits = p.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 13 && !/^(19|20)\d{2}\D+(19|20)\d{2}$/.test(p);
  });
  const inText = (re: RegExp) => all.match(re)?.[0];
  const linkedinText = inText(/linkedin\.com\/in\/[A-Za-z0-9_%-]+/i);
  const githubText = inText(/github\.com\/[A-Za-z0-9_-]+/i);
  const linkedinLink = links.find((l) => /linkedin\.com\/in\//i.test(l));
  const githubLink = links.find((l) => /github\.com\/[A-Za-z0-9_-]+/i.test(l));
  const urls: string[] = [...(all.match(URL_I) ?? [])];
  urls.push(...(maskLinks(all).match(BARE_DOMAIN) ?? []));
  const website = urls.find((u) => !u.includes("@") && !/linkedin|github/i.test(u))
    ?? links.find((l) => /^https?:/i.test(l) && !/linkedin|github/i.test(l));

  const top = lines.map((l) => l.trim()).filter(Boolean).slice(0, 3);
  let first = top[0] ?? "";
  const titleLine = /^(resume|résumé|curriculum vitae|cv|bio[\s-]?data)$/i.test(first.replace(/[^A-Za-zé -]/g, "").trim());
  if (titleLine) first = top[1] ?? "";
  const candidate = first.split(/\s*[|,•·]\s*/)[0]!.trim();
  const name = /^[A-Za-z][A-Za-z.'\- ]{2,40}$/.test(candidate) && candidate.split(/\s+/).length <= 5 && !matchHeading(candidate) ? candidate : undefined;

  const head = `${lines.slice(0, 10).join("\n")}\n${header}`.toLowerCase();
  const place = PLACES.find((p) => new RegExp(`(?<![a-z])${esc(p)}(?![a-z])`).test(head));
  const location = place ? capitalize(place) : undefined;

  const body = text;
  const onlyInHeader = !!header && [email, phone].some((v) => v && !body.includes(v));
  return {
    contact: { name, email, phone, linkedin: linkedinText ?? linkedinLink, github: githubText ?? githubLink, website, location },
    titleLine,
    linkedinHidden: !linkedinText && !!linkedinLink,
    githubHidden: !githubText && !!githubLink,
    onlyInHeader,
  };
}

// ───────── bullets ─────────

type Bullet = { text: string; index: number; marked: boolean };
const WEAK_STARTS = new Set(["worked", "helped", "assisted", "handled", "participated", "involved", "responsible", "tasked", "was", "were", "did", "got", "learned", "learnt", "used", "utilized", "utilised", "attended", "went", "made", "i", "my", "we", "our"]);

function collectBullets(lines: string[], offsets: number[], ranges: [number, number][]) {
  const bullets: Bullet[] = [];
  for (const [start, end] of ranges) {
    let cur: Bullet | null = null;
    for (let i = start; i < end; i++) {
      const line = lines[i]!;
      const t = line.trim();
      if (!t) { cur = null; continue; }
      if (t.startsWith("• ")) {
        cur = { text: t.slice(2).trim(), index: offsets[i]! + line.indexOf("•") + 2, marked: true };
        bullets.push(cur);
        continue;
      }
      const continues = cur && (/^[a-z(&]/.test(t) || (!/[.!?:]$/.test(cur.text) && t.length > 25 && !DATE_LIKE.test(t) && !t.includes("|")));
      if (cur && continues) cur.text += ` ${t}`;
      else cur = null;
    }
  }
  if (bullets.length) return bullets;
  // No bullet markers: treat descriptive lines as bullets so content can still be judged.
  for (const [start, end] of ranges) for (let i = start; i < end; i++) {
    const t = lines[i]!.trim();
    if (wordList(t).length >= 8) bullets.push({ text: t, index: offsets[i]! + lines[i]!.indexOf(t), marked: false });
  }
  return bullets;
}

const firstWord = (s: string) => (s.match(/^[A-Za-z][A-Za-z-]*/)?.[0] ?? "").toLowerCase();
const isPast = (w: string) => IRREGULAR_PAST.has(w) || (/^[a-z]{3,}ed$/.test(w) && !WEAK_STARTS.has(w));
const isPresent = (w: string) => PRESENT_VERBS.has(w) || (w.endsWith("s") && PRESENT_VERBS.has(w.slice(0, -1))) || (w.endsWith("es") && PRESENT_VERBS.has(w.slice(0, -2))) || (/^[a-z]{3,}ing$/.test(w) && !!ING_TO_PAST[w]);
const isActionVerb = (w: string) => !WEAK_STARTS.has(w) && (ACTION_VERBS.has(w) || isPast(w) || isPresent(w));

/** A number, percentage, money or count — ignoring years and versions like HTML5 or Python 3. */
export function hasMetric(text: string) {
  const stripped = text.replace(/\b(19|20)\d{2}\b/g, " ").replace(/\b[A-Za-z]+\d+[A-Za-z0-9]*\b/g, " ").replace(/\b\d+\s*(st|nd|rd|th)\s+(year|semester|sem)\b/gi, " ");
  return /\d|%|₹|\$|\b(two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundreds?|thousands?|millions?|lakhs?|crores?|doubled?|tripled?|halved)\b/i.test(stripped);
}

export function pastTense(ing: string) {
  const lower = ing.toLowerCase();
  const known = ING_TO_PAST[lower];
  if (known) return known;
  const stem = lower.slice(0, -3);
  return /[^aeiou]y$/.test(stem) ? `${stem.slice(0, -1)}ied` : `${stem}ed`;
}

/** A stronger version of a weak bullet, keeping its content; placeholders in [brackets] are for the student to fill. */
export function rewriteBullet(text: string): BulletRewrite | null {
  const reasons: string[] = [];
  let s = text.trim().replace(/[.;]$/, "");
  const replace = (re: RegExp, fn: (m: RegExpMatchArray) => string, reason: string) => {
    const m = s.match(re);
    if (!m) return false;
    s = capitalize(fn(m) + s.slice(m[0].length));
    reasons.push(reason);
    return true;
  };
  replace(/^(?:I|We)\s+(?=[a-z])/, () => "", "Drop “I/We” — resumes are written without pronouns");
  const opener = "Open with a strong action verb";
  replace(/^(?:was\s+|were\s+)?responsible\s+for\s+([a-z]+ing)\b/i, (m) => pastTense(m[1]!), opener)
    || replace(/^(?:was\s+|were\s+)?responsible\s+for\s+/i, () => "Managed ", opener)
    || replace(/^tasked\s+with\s+([a-z]+ing)\b/i, (m) => pastTense(m[1]!), opener)
    || replace(/^in\s+charge\s+of\s+/i, () => "Led ", opener)
    || replace(/^worked\s+on\s+([a-z]+ing)\b/i, (m) => pastTense(m[1]!), opener)
    || replace(/^worked\s+on\s+/i, () => "Built ", opener)
    || replace(/^worked\s+with\s+/i, () => "Collaborated with ", opener)
    || replace(/^(?:helped|assisted)\s+(the\s+)?(team|group|developers?|designers?|engineers?|colleagues?|staff|members?)\s+to\s+/i, (m) => `Worked with ${m[1] ?? ""}${m[2]!.toLowerCase()} to `, opener)
    || replace(/^(?:helped|assisted)(?:\s+(?:in|with))?\s+([a-z]+ing)\b/i, (m) => `Contributed to ${m[1]!.toLowerCase()}`, opener)
    || replace(/^(?:helped|assisted)(?:\s+to)?\s+/i, () => "Contributed to ", opener)
    || replace(/^(?:was\s+)?(?:involved|participated)\s+in\s+/i, () => "Contributed to ", opener)
    || replace(/^handled\s+/i, () => "Managed ", opener)
    || replace(/^(?:duties|tasks|responsibilities)\s+included:?\s+/i, () => "", opener);
  if (!hasMetric(s)) {
    s += " — [add the result: e.g. used by 500+ students, cut load time by 30%]";
    reasons.push("Add a measurable result");
  }
  return reasons.length ? { original: text, suggestion: s, reasons } : null;
}

// ───────── grammar & spelling ─────────

const matchCase = (found: string, fix: string) =>
  found === found.toUpperCase() && found.length > 1 ? fix.toUpperCase() : /^[A-Z]/.test(found) ? capitalize(fix) : fix;
const ABBREVIATIONS = new Set(["etc", "vs", "approx", "incl", "govt", "dept", "pvt", "ltd", "nos", "fig", "viz", "resp", "est", "misc", "dist", "max", "min", "avg", "sr", "jr"]);
const PASSIVE_OK = "awarded|selected|promoted|nominated|invited|recognized|recognised|ranked|chosen|appointed|elected|shortlisted|certified|honored|honoured|featured|placed|admitted|offered|granted|based|located|interested|skilled|experienced|required|expected|scheduled|involved|qualified|published|accepted";
const PRONOUN_OK_LINE = /hereby declare|declaration/i;

export function findGrammarIssues(text: string, masked: string, bullets: Bullet[], summary: string) {
  const byKey = new Map<string, GrammarIssue>();
  const add = (type: IssueType, message: string, found: string, index: number, suggestion?: string) => {
    const key = `${type}|${message}|${found}|${suggestion ?? ""}`;
    const prev = byKey.get(key);
    if (prev) { prev.count++; if (prev.positions.length < 20) prev.positions.push(index); return; }
    const ls = text.lastIndexOf("\n", index - 1) + 1;
    const le = text.indexOf("\n", index);
    const line = text.slice(ls, le === -1 ? undefined : le);
    const at = index - ls;
    const context = `${at > 70 ? "…" : ""}${line.slice(Math.max(0, at - 70), at + found.length + 70)}${at + found.length + 70 < line.length ? "…" : ""}`;
    byKey.set(key, { type, message, found, suggestion, context: context.trim(), positions: [index], count: 1 });
  };

  // Spelling and the official casing of technology names
  for (const m of masked.matchAll(/[A-Za-z][A-Za-z0-9]*/g)) {
    const token = m[0];
    const lower = token.toLowerCase();
    const fix = MISSPELLINGS[lower];
    if (fix) { add("spelling", "Possible spelling mistake", token, m.index!, matchCase(token, fix)); continue; }
    const official = TECH_CASING[lower];
    if (official && token !== official) {
      const officialIsAcronym = official === official.toUpperCase();
      if (officialIsAcronym || !(token === token.toUpperCase() && token.length > 1)) add("capitalization", `The official spelling is “${official}”`, token, m.index!, official);
    }
  }
  // Repeated words: "the the"
  for (const m of masked.matchAll(/\b([A-Za-z]{2,})[ \t]+\1\b/gi)) {
    if (/^(that|had)$/i.test(m[1]!)) continue;
    add("grammar", "Repeated word", m[0], m.index!, m[1]);
  }
  // Lower-case "i" used as a pronoun
  for (const m of masked.matchAll(/(?<=^|[\s(])i(?=[ \t,]|'m|'ve|'ll|'d)/gm)) add("grammar", "“I” is always capitalised", "i", m.index!, "I");
  // a / an
  for (const m of masked.matchAll(/(?<![A-Za-z])a[ \t]+([aeio][a-z]+)\b/g)) {
    if (/^(one|once|and|or|in|into|is|as|at|on|onto|of|it|if|over|out)$/.test(m[1]!) || m[1]!.startsWith("one")) continue;
    add("grammar", "Use “an” before a vowel sound", m[0], m.index!, `an ${m[1]}`);
  }
  for (const m of masked.matchAll(/(?<![A-Za-z])an[ \t]+([b-df-hj-np-tv-z][a-z]+)\b/g)) {
    if (/^(hour|hours|hourly|honest|honestly|honor|honour|honorable|honourable|heir|herb|and|or)$/.test(m[1]!)) continue;
    add("grammar", "Use “a” before a consonant sound", m[0], m.index!, `a ${m[1]}`);
  }
  // A sentence that starts in lower case: "…the app. it was…"
  for (const m of masked.matchAll(/\b([a-z]{3,})\.[ \t]+([a-z]{3,})\b/g)) {
    if (ABBREVIATIONS.has(m[1]!)) continue;
    const at = m.index! + m[0].length - m[2]!.length;
    add("grammar", "Start the sentence with a capital letter", m[2]!, at, capitalize(m[2]!));
  }
  // Punctuation and spacing
  for (const m of masked.matchAll(/[A-Za-z0-9)][ \t]+([,;])/g)) add("punctuation", "No space before a comma or semicolon", m[0].slice(1), m.index! + 1, m[1]);
  for (const m of masked.matchAll(/[a-z]([,;])(?=[A-Za-z])/g)) add("punctuation", "Add a space after the comma", m[1]!, m.index! + 1, `${m[1]} `);
  for (const m of masked.matchAll(/(?<!\.)\.\.(?!\.)|,,|[!?]{2,}/g)) add("punctuation", "Doubled punctuation", m[0], m.index!, m[0][0]);
  // Bullets that start in lower case
  for (const b of bullets) {
    const w = b.text.match(/^[a-z][A-Za-z-]*/)?.[0];
    if (w && !["iOS", "jQuery", "npm", "pandas", "e-commerce"].some((x) => x.toLowerCase() === w.toLowerCase())) add("capitalization", "Start the bullet with a capital letter", w, b.index, capitalize(w));
  }
  // Style: first person, passive voice, very long sentences
  const lines = text.split("\n");
  let offset = 0;
  for (const line of lines) {
    if (!PRONOUN_OK_LINE.test(line)) {
      const maskedLine = masked.slice(offset, offset + line.length);
      for (const m of maskedLine.matchAll(/\b(I|[Mm]y|[Mm]e|[Mm]yself|[Ww]e|[Oo]ur)\b/g)) add("style", "Avoid first-person pronouns (I, my, we) on a resume", m[0], offset + m.index!, "remove it");
      for (const m of maskedLine.matchAll(new RegExp(`\\b(?:was|were|is|are|been|being)[ \\t]+(?!(?:${PASSIVE_OK})\\b)([a-z]+ed|built|led|written|done|made|given|taken|shown|held|run)\\b`, "gi"))) {
        add("style", "Passive voice — say what you did with an action verb", m[0], offset + m.index!);
      }
    }
    offset += line.length + 1;
  }
  const long = [...bullets.map((b) => ({ text: b.text, index: b.index })), ...summary.split(/(?<=[.!?])\s+/).map((t) => ({ text: t, index: text.indexOf(t.slice(0, 40)) }))];
  for (const s of long) {
    const n = wordList(s.text).length;
    if (n > 40 && s.index >= 0) add("style", `Very long sentence (${n} words) — split it or cut filler`, s.text.slice(0, 60) + "…", s.index);
  }
  return [...byKey.values()];
}

// ───────── job match ─────────

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Years of work shown by the date ranges in an Experience section, overlaps counted once. Null when it has none. */
export function yearsOfExperience(text: string, now = new Date()): number | null {
  const point = "(?:(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s*'?)|(?:(0?[1-9]|1[0-2])[/.-]))?((?:19|20)\\d{2})";
  const month = (name?: string, no?: string) => (name ? MONTHS.indexOf(name.toLowerCase()) : no ? Number(no) - 1 : null);
  const nowAt = now.getFullYear() * 12 + now.getMonth();
  const ranges: [number, number][] = [];
  for (const m of text.matchAll(new RegExp(`${point}\\s*(?:-|–|—|to|till|until)\\s*(?:${point}|(present|current|now|till date|date|ongoing))`, "gi"))) {
    const from = Number(m[3]) * 12 + (month(m[1], m[2]) ?? 0);
    // "2021 - 2023" without months is two years; with months the last one counts too.
    const toMonth = month(m[4], m[5]);
    const to = m[7] ? nowAt + 1 : Number(m[6]) * 12 + (toMonth === null ? 0 : toMonth + 1);
    if (to > from && from <= nowAt) ranges.push([from, Math.min(to, nowAt + 1)]);
  }
  if (!ranges.length) return null;
  ranges.sort((a, b) => a[0] - b[0]);
  let months = 0, end = 0;
  for (const [from, to] of ranges) { months += Math.max(0, to - Math.max(from, end)); end = Math.max(end, to); }
  return Math.round((months / 12) * 10) / 10;
}

type Keyword = { name: string; kind: KeywordResult["kind"]; weight: number; aliases: string[] };

/** The skill list's entry for a name or any other way of writing it ("ReactJS" → React). */
export function lookupSkill(name: string) {
  const n = name.trim().toLowerCase();
  return SKILLS.find((s) => s.name.toLowerCase() === n || s.aliases.some((a) => a.replace(/^=/, "").toLowerCase() === n));
}

export function jobKeywords(job: JobInput): Keyword[] {
  const map = new Map<string, Keyword>();
  const add = (k: Keyword) => {
    const key = k.name.toLowerCase();
    const prev = map.get(key);
    if (prev && prev.weight >= k.weight) { prev.aliases = [...new Set([...prev.aliases, ...k.aliases])]; return; }
    map.set(key, { ...k, aliases: [...new Set([...(prev?.aliases ?? []), ...k.aliases])] });
  };
  const own = (skill: string) => (skill.length <= 3 ? `=${skill}` : skill);
  for (const skill of job.skills ?? []) { const d = lookupSkill(skill); add({ name: d?.name ?? skill, kind: "required", weight: 3, aliases: [...(d?.aliases ?? []), own(skill)] }); }
  for (const skill of job.preferredSkills ?? []) { const d = lookupSkill(skill); add({ name: d?.name ?? skill, kind: "preferred", weight: 2, aliases: [...(d?.aliases ?? []), own(skill)] }); }
  const jd = maskLinks(`${job.title}\n${job.text}`);
  for (const entry of SKILLS) {
    const hits = countAliases(jd, entry.aliases);
    if (hits) add({ name: entry.name, kind: entry.soft ? "soft" : "skill", weight: entry.soft ? 1 : hits >= 2 ? 2 : 1.5, aliases: entry.aliases });
  }
  // Other acronyms the job repeats (SAP, ERP, KYC…) that aren't in the skills list.
  const covered = (t: string) => [...map.values()].some((k) => k.name.toLowerCase() === t.toLowerCase() || k.aliases.some((a) => a.replace(/^=/, "").toLowerCase() === t.toLowerCase()));
  const acronyms = new Map<string, number>();
  for (const m of jd.matchAll(/(?<![A-Za-z0-9.])[A-Z][A-Z0-9&]{1,5}(?![A-Za-z0-9])/g)) if (!ACRONYM_STOPLIST.has(m[0]) && !/^\d/.test(m[0])) acronyms.set(m[0], (acronyms.get(m[0]) ?? 0) + 1);
  for (const [token, n] of acronyms) if (n >= 2 && !covered(token)) add({ name: token, kind: "keyword", weight: 1, aliases: [`=${token}`] });
  return [...map.values()].sort((a, b) => b.weight - a.weight).slice(0, 40);
}

const DEGREES: { key: string; label: string; patterns: RegExp[] }[] = [
  { key: "btech", label: "B.Tech", patterns: [/\bB\.?\s?Tech\b/i, /Bachelor(?:'s)? of Technology/i] },
  { key: "be", label: "B.E.", patterns: [/\bB\.\s?E\b\.?/, /\bBE\b/, /Bachelor(?:'s)? of Engineering/i] },
  { key: "mtech", label: "M.Tech", patterns: [/\bM\.?\s?Tech\b/i, /Master(?:'s)? of Technology/i] },
  { key: "me", label: "M.E.", patterns: [/\bM\.\s?E\b\.?/, /Master(?:'s)? of Engineering/i] },
  { key: "bsc", label: "B.Sc", patterns: [/\bB\.?\s?Sc\b/i, /Bachelor(?:'s)? of Science/i] },
  { key: "msc", label: "M.Sc", patterns: [/\bM\.?\s?Sc\b/i, /Master(?:'s)? of Science/i] },
  { key: "bca", label: "BCA", patterns: [/\bBCA\b/i, /Bachelor(?:'s)? of Computer Applications?/i] },
  { key: "mca", label: "MCA", patterns: [/\bMCA\b/i, /Master(?:'s)? of Computer Applications?/i] },
  { key: "bcom", label: "B.Com", patterns: [/\bB\.?\s?Com\b/i, /Bachelor(?:'s)? of Commerce/i] },
  { key: "mba", label: "MBA", patterns: [/\bMBA\b/i, /Master(?:'s)? of Business Administration/i] },
  { key: "bba", label: "BBA", patterns: [/\bBBA\b/i, /Bachelor(?:'s)? of Business Administration/i] },
  { key: "diploma", label: "Diploma", patterns: [/\bDiploma\b/i] },
  { key: "phd", label: "Ph.D", patterns: [/\bPh\.?\s?D\b/i, /Doctor(?:ate)? of Philosophy/i] },
];
const degreeKey = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

const TITLE_NOISE = /\b(senior|sr|junior|jr|lead|principal|staff|associate|trainee|intern|internship|fresher|freshers|graduate|entry|level|i{1,3}|iv)\b\.?/gi;
const TITLE_STOP = new Set(["and", "the", "for", "with", "of", "in", "to", "a", "an", "or"]);
const TITLE_SYNONYMS: [RegExp, string][] = [[/\bdeveloper\b/i, "engineer"], [/\bengineer\b/i, "developer"], [/\bprogrammer\b/i, "developer"]];

function matchTitle(title: string, resume: string): JobMatch["title"] {
  const core = title.replace(/\(.*?\)/g, " ").replace(TITLE_NOISE, " ").replace(/[^A-Za-z0-9+#./ ]/g, " ").replace(/\s+/g, " ").trim();
  if (!core) return { status: "none", matchedWords: [] };
  const variants = [core, ...TITLE_SYNONYMS.filter(([re]) => re.test(core)).map(([re, to]) => core.replace(re, to))];
  if (variants.some((v) => aliasRegex(v).test(resume))) return { status: "full", matchedWords: core.split(" ") };
  const words = core.split(" ").filter((w) => w.length > 1 && !TITLE_STOP.has(w.toLowerCase()));
  const matchedWords = words.filter((w) => aliasRegex(w).test(resume));
  return { status: words.length && matchedWords.length / words.length >= 0.5 ? "partial" : "none", matchedWords };
}

function matchJob(job: JobInput, resumeMasked: string): JobMatch & { stuffed: string[] } {
  const keywords: KeywordResult[] = jobKeywords(job).map((k) => {
    const count = countAliases(resumeMasked, k.aliases);
    return { name: k.name, kind: k.kind, weight: k.weight, found: count > 0, count };
  });
  const total = keywords.reduce((n, k) => n + k.weight, 0);
  const keywordShare = total ? keywords.filter((k) => k.found).reduce((n, k) => n + k.weight, 0) / total : 1;
  const title = matchTitle(job.title, resumeMasked);
  const titleShare = title.status === "full" ? 1 : title.status === "partial" ? 0.5 : 0;
  let education: JobMatch["education"];
  if (job.eligibleDegrees?.length) {
    const found = job.eligibleDegrees.some((d) => {
      const known = DEGREES.find((x) => x.key === degreeKey(d) || degreeKey(x.label) === degreeKey(d));
      return known ? known.patterns.some((re) => re.test(resumeMasked)) : resumeMasked.toLowerCase().includes(d.toLowerCase());
    });
    education = { required: job.eligibleDegrees, found };
  }
  const score = Math.round(100 * (education
    ? 0.7 * keywordShare + 0.15 * titleShare + 0.15 * (education.found ? 1 : 0)
    : 0.8 * keywordShare + 0.2 * titleShare));
  return {
    score,
    job: { title: job.title, company: job.company, id: job.id },
    keywords,
    title,
    education,
    experienceMin: job.experienceMin || undefined,
    stuffed: keywords.filter((k) => k.count > 10).map((k) => k.name),
  };
}

// ───────── report ─────────

const CATEGORY_LABEL: Record<CategoryKey, string> = {
  match: "Skills match", background: "Education & experience", parse: "ATS parseability", contact: "Contact details", sections: "Sections & structure", content: "Content & impact", grammar: "Grammar & spelling",
};
/** What the resume says counts most. Being readable, and tidy, is expected of every resume. */
const BASE_WEIGHTS: Partial<Record<CategoryKey, number>> = { parse: 15, contact: 10, sections: 20, content: 45, grammar: 10 };
/** With a job: 90% skills (required > preferred > other > soft), 10% education and experience. */
const JOB_WEIGHTS: Partial<Record<CategoryKey, number>> = { match: 90, background: 10 };
const CREDIT: Record<CheckStatus, number> = { pass: 1, warn: 0.5, fail: 0 };
const grade = (n: number, warnFrom: number, failFrom: number): CheckStatus => (n >= failFrom ? "fail" : n >= warnFrom ? "warn" : "pass");

export function analyzeResume(input: ExtractedResume, meta: { id: string; name: string; /** Made by the Resume Builder, so not checked for being a resume. */ built?: boolean }, job?: JobInput | null, now = new Date()): AtsReport {
  const raw = input.text.slice(0, MAX_TEXT);
  const undecodable = (raw.match(/�/g)?.length ?? 0) + (raw.match(/\(cid:\d+\)/g)?.length ?? 0);
  const text = normalizeText(raw);
  const masked = maskLinks(text);
  const lines = text.split("\n");
  const offsets: number[] = [];
  lines.reduce((o, l) => (offsets.push(o), o + l.length + 1), 0);
  const words = wordList(text).length;
  const nonSpace = text.replace(/\s/g, "").length || 1;
  const icons = (text.match(/[-]|(?![©®™])\p{Extended_Pictographic}/gu) ?? []).length;

  const { sections, unknown } = findSections(lines);
  const has = (key: string) => sections.some((s) => s.key === key);
  const sectionText = (key: string) => sections.filter((s) => s.key === key).map((s) => [s.inline ?? "", ...lines.slice(s.line + 1, s.end)].join("\n")).join("\n");
  const { contact, titleLine, linkedinHidden, githubHidden, onlyInHeader } = detectContact(lines, text, input.layout.headerFooterText, input.layout.links);

  const ranges: [number, number][] = sections.filter((s) => s.key === "experience" || s.key === "projects").map((s) => [s.line + 1, s.end]);
  const bullets = collectBullets(lines, offsets, ranges.length ? ranges : [[Math.min(3, lines.length), lines.length]]);
  const marked = bullets.filter((b) => b.marked).length;
  const summary = sectionText("summary");
  const workText = [sectionText("experience"), sectionText("projects")].filter(Boolean).join("\n");
  const workWords = wordList(workText);
  const suspiciousWords = workWords.filter(looksLikeNonsenseWord);
  const keyboardMatches = workText.match(KEYBOARD_MASH) ?? [];
  const repeatedPhrases = repeatedLongPhraseCount(workText);
  const severeContentProblem = keyboardMatches.length >= 2 ||
    (suspiciousWords.length >= 4 && suspiciousWords.length / Math.max(1, workWords.length) >= 0.08) || repeatedPhrases >= 2;
  const contentQualitySignal = keyboardMatches.length > 0 || suspiciousWords.length > 0 || repeatedPhrases > 0;
  const skillsFound = SKILLS.filter((s) => !s.soft && countAliases(masked, s.aliases) > 0).map((s) => s.name);
  const techy = skillsFound.filter((n) => !["Excel", "MS Office", "PowerPoint", "Sales", "Accounting", "Negotiation", "Customer Service", "Recruitment", "Canva", "Tally"].includes(n)).length >= 3;

  const notResume = meta.built ? null : whyNotResume({
    text, words, pages: input.pages, contact, sections: new Set(sections.map((s) => s.key)), skills: skillsFound.length,
    hasDegree: DEGREES.some((d) => d.patterns.some((re) => re.test(masked))),
  });

  // A heading alone isn't a section: each needs something under it.
  const educationWords = wordList(sectionText("education")).length;
  const listedSkills = sectionText("skills").split(/[,|•;\n\t]|\s{2,}|\s[-–]\s/).map((x) => x.replace(/^[^:]*:\s*/, "").trim()).filter((x) => x.length > 1);
  const filled = { work: workWords.length >= 25, education: educationWords >= 4, skills: listedSkills.length >= 3 };

  const checks: AtsCheck[] = [];
  const check = (category: CategoryKey, id: string, label: string, status: CheckStatus, detail: string, fix: string | undefined, weight: number, credit?: number) =>
    checks.push({ category, id, label, status, detail, fix: status === "pass" ? undefined : fix, weight, credit });

  // ── Parseability
  check("parse", "file-type", "File type", "pass", `${input.kind.toUpperCase()} — a format applicant tracking systems can read.`, undefined, 2);
  check("parse", "readable", "Readable text", words < 30 ? "fail" : words < 100 ? "warn" : "pass",
    words < 30 ? `Almost no text could be read from this file (${plural(words, "word")}).` : `${plural(words, "word")} of text were read from the file.`,
    "Create the resume in Word or Google Docs and export it as a text-based PDF or DOCX — not a scan, photo or design-tool image.", 5);
  if (input.kind === "pdf" && input.pages) {
    const sp = input.layout.scannedPages;
    check("parse", "scanned", "Text, not images", sp >= input.pages ? "fail" : sp > 0 ? "warn" : "pass",
      sp ? `${plural(sp, "page")} of ${input.pages} ${sp === 1 ? "is an image" : "are images"} with no readable text.` : "Every page has selectable text.",
      "Rebuild those pages as real text. ATS software can't read text inside images or scans.", 4);
  }
  const garbled = undecodable / nonSpace;
  check("parse", "encoding", "Clean characters", garbled > 0.02 ? "fail" : garbled > 0.005 ? "warn" : "pass",
    undecodable ? `${plural(undecodable, "character")} couldn't be decoded — an ATS would read gibberish there.` : "All characters decode cleanly.",
    "Re-export the PDF using a standard font (Arial, Calibri, Times New Roman) with “embed fonts” switched on.", 4);
  check("parse", "columns", "Single-column layout", input.layout.multiColumn ? "warn" : "pass",
    input.layout.multiColumn ? "The text appears to be in two or more columns. Many ATS read straight across the page and mix the columns together." : "The text reads in a single column.",
    "Use a single-column layout, with sections stacked top to bottom.", 3);
  if (input.kind === "docx") {
    check("parse", "tables", "No tables", input.layout.tables ? "warn" : "pass",
      input.layout.tables ? `${plural(input.layout.tables, "table")} found. ATS often scramble the order of table cells.` : "No tables.",
      "Replace tables with plain lines, e.g. “B.E. Computer Science — Anna University, 2026 — CGPA 8.2”.", 2);
    check("parse", "text-boxes", "No text boxes", input.layout.textBoxes ? "fail" : "pass",
      input.layout.textBoxes ? `${plural(input.layout.textBoxes, "text box", "text boxes")} found. Text inside text boxes is often skipped entirely.` : "No text boxes.",
      "Move the text out of text boxes and shapes into the normal page body.", 3);
    const hf = input.layout.headerFooterText;
    check("parse", "header-footer", "Nothing important in header/footer", onlyInHeader ? "fail" : hf ? "warn" : "pass",
      onlyInHeader ? "Your contact details are only in the page header or footer, which many ATS skip." : hf ? "Some text is in the page header or footer, which many ATS skip." : "The header and footer are empty.",
      "Put your name, email and phone at the top of the page body instead of the header/footer.", onlyInHeader ? 3 : 1);
  }
  check("parse", "graphics", "No photos or graphics", input.layout.images ? "warn" : "pass",
    input.layout.images ? `${plural(input.layout.images, "image")} found (a photo, logo, icons or skill bars).` : "No images.",
    "Remove photos, logos, icons and rating bars. An ATS can't read them, and photos can lead to bias.", 2);
  check("parse", "symbols", "No icons or emoji", icons ? "warn" : "pass",
    icons ? `${plural(icons, "icon or emoji character")} that an ATS can't read.` : "No icons or emoji.",
    "Replace icons (📞 ✉ ★) with plain labels such as “Phone:” and “Email:”.", 2);
  if (input.sizeBytes > 2 * 1024 * 1024) check("parse", "size", "File size", "warn", `${(input.sizeBytes / 1024 / 1024).toFixed(1)} MB — large for a resume, usually because of images.`, "Keep the file under 1 MB: remove images and export with standard fonts.", 1);

  // ── Contact
  check("contact", "name", "Name at the top", contact.name ? "pass" : "warn", contact.name ? `Name: ${contact.name}.` : "Your name wasn't found on the first line.", "Put your full name alone on the first line.", 2);
  if (titleLine) check("contact", "title-line", "No “Resume” title", "warn", "The resume starts with a title like “Resume” or “Curriculum Vitae” instead of your name.", "Delete the title — your name is the heading.", 1);
  check("contact", "email", "Email address", contact.email ? "pass" : "fail", contact.email ? `Email: ${contact.email}.` : "No email address found.", "Add a professional email address (e.g. firstname.lastname@gmail.com) near the top.", 3);
  check("contact", "phone", "Phone number", contact.phone ? "pass" : "fail", contact.phone ? `Phone: ${contact.phone}.` : "No phone number found.", "Add your mobile number with country code, e.g. +91 98765 43210.", 3);
  check("contact", "linkedin", "LinkedIn profile", contact.linkedin && !linkedinHidden ? "pass" : "warn",
    linkedinHidden ? "Your LinkedIn link is hidden behind a word or icon; the ATS keeps only the visible text." : contact.linkedin ? `LinkedIn: ${contact.linkedin}.` : "No LinkedIn profile URL found.",
    "Write out the full URL, e.g. linkedin.com/in/your-name.", 2);
  check("contact", "location", "Location", contact.location ? "pass" : "warn", contact.location ? `Location: ${contact.location}.` : "No city or state found near the top.", "Add your city and state (e.g. Chennai, Tamil Nadu). Recruiters filter candidates by location.", 1);
  if (techy) check("contact", "portfolio", "GitHub or portfolio", (contact.github && !githubHidden) || contact.website ? "pass" : "warn",
    githubHidden ? "Your GitHub link is hidden behind a word or icon." : contact.github || contact.website ? `Link: ${contact.github ?? contact.website}.` : "No GitHub or portfolio link for a technical resume.",
    "Add your GitHub or portfolio URL as visible text so reviewers can see your work.", 1);

  // ── Sections
  const recognised = new Set(sections.map((s) => s.key));
  check("sections", "headings", "Standard headings", recognised.size >= 3 ? "pass" : recognised.size >= 2 ? "warn" : "fail",
    `Found: ${[...recognised].map((k) => SECTION_HEADINGS[k]?.label ?? k).join(", ") || "none"}.`,
    "Put each section under a clear heading on its own line: Summary, Experience, Projects, Education, Skills, Certifications.", 3);
  check("sections", "experience", "Experience", !filled.work ? "fail" : has("experience") ? "pass" : "warn",
    !has("experience") && !has("projects") ? "No Experience or Projects section." : !filled.work ? `Only ${plural(workWords.length, "word")} under Experience and Projects.` : has("experience") ? "Experience section found." : "No Experience section (Projects found).",
    !filled.work && (has("experience") || has("projects")) ? "Say what you did for each role and project: what you built, the tools you used and the result." : has("projects") ? "Fine for a fresher — but add internships, freelance, part-time or volunteer work under an “Experience” heading if you have any." : "Add an Experience or Projects section that shows what you have built or done.", 5, filled.work && !has("experience") ? 0.75 : undefined);
  check("sections", "education", "Education", filled.education ? "pass" : "fail", filled.education ? "Education section found." : has("education") ? "The Education section is almost empty." : "No Education section.", "Add an “Education” section with degree, institution, year and CGPA.", 4);
  check("sections", "skills", "Skills", filled.skills ? "pass" : "fail", filled.skills ? "Skills section found." : has("skills") ? `The Skills section lists only ${plural(listedSkills.length, "skill")}.` : "No Skills section.", "Add a “Skills” section listing your tools and technologies — ATS match keywords against it.", 4);
  check("sections", "summary", "Summary", has("summary") ? "pass" : "warn", has("summary") ? "Summary section found." : "No Summary or Objective.", "Add a 2–3 line summary: who you are, your strongest skills, and the role you want.", 2);
  check("sections", "extras", "Certifications or achievements", has("certifications") || has("achievements") ? "pass" : "warn",
    has("certifications") || has("achievements") ? "Certifications or achievements listed." : "No Certifications or Achievements section.",
    "Add certifications, hackathons, awards or ranks — they add keywords and credibility.", 1);
  if (unknown.length) check("sections", "unknown-headings", "Recognisable heading names", "warn", `These look like headings an ATS won't recognise: ${quote(unknown)}.`, "Rename them to standard headings such as Experience, Projects, Skills or Achievements.", 2);

  // ── Content & impact
  check("content", "length", "Length", words < 200 ? "fail" : words < 350 ? "warn" : words > 1100 ? "warn" : "pass",
    `${plural(words, "word")}${input.pages ? ` on ${plural(input.pages, "page")}` : ""}.`,
    words < 350 ? "Add more detail: projects, internships, skills, achievements — aim for 400–800 words." : "Trim it: keep the most relevant, recent work. One page for freshers, two at most.", 3);
  check("content", "description-quality", "Readable project and experience descriptions",
    severeContentProblem ? "fail" : contentQualitySignal ? "warn" : "pass",
    severeContentProblem
      ? `Found ${keyboardMatches.length} keyboard-mash sequence(s), ${suspiciousWords.length} unusual long word(s), and ${repeatedPhrases} repeated phrase(s) in project or experience text. The text can be extracted, but it does not read like a clear description of work.`
      : contentQualitySignal
        ? "Some project or experience text may contain unusual or repeated wording. Review it for accidental filler or typing errors."
        : "Project and experience text does not show obvious keyboard-mash or repeated passages.",
    "Replace accidental filler with 2–4 concise bullets for each project: what you built, the tools you used, and a result you can support.", 3); // nonsense text is also capped at 49 below
  if (input.pages && input.pages > 2) check("content", "pages", "Page count", "fail", `${input.pages} pages.`, "Keep it to one page as a fresher, two pages at most.", 2);
  check("content", "bullets", "Bullet points", marked >= 3 ? "pass" : "warn", marked >= 3 ? `${plural(marked, "bullet point")} under experience and projects.` : "Experience and projects are written as paragraphs, not bullet points.", "Describe each role and project in 2–5 bullet points, one achievement per bullet.", 2);
  const quantified = bullets.filter((b) => hasMetric(b.text)).length;
  const verbStarts = bullets.filter((b) => isActionVerb(firstWord(b.text))).length;
  if (bullets.length >= 3) {
    const q = quantified / bullets.length, v = verbStarts / bullets.length;
    check("content", "metrics", "Quantified results", q >= 0.4 ? "pass" : q >= 0.2 ? "warn" : "fail", `${quantified} of ${bullets.length} bullets include a number or measurable result.`,
      "Add numbers: users served, % faster, time or money saved, team size, rank or marks. E.g. “Cut page load time by 40%”.", 6, Math.min(1, q / 0.4));
    check("content", "action-verbs", "Action verbs", v >= 0.7 ? "pass" : v >= 0.4 ? "warn" : "fail", `${verbStarts} of ${bullets.length} bullets start with a strong action verb.`,
      "Start every bullet with a past-tense action verb: Built, Led, Designed, Automated, Improved, Reduced.", 5, Math.min(1, v / 0.7));
  } else {
    check("content", "metrics", "Quantified results", "warn", "Too few bullet points to show measurable results.", "Add bullet points with numbers: users, % improvement, time saved, rank.", 6);
  }
  const prose = `${bullets.map((b) => b.text).join("\n")}\n${summary}`;
  const weak = WEAK_PHRASES.filter((w) => w.pattern.test(prose));
  check("content", "weak-phrases", "Strong wording", grade(weak.length, 1, 3), weak.length ? `Weak phrases: ${quote(weak.map((w) => w.phrase))}.` : "No weak phrases like “responsible for” or “worked on”.",
    weak.slice(0, 3).map((w) => `Replace “${w.phrase}” with ${w.better}.`).join(" "), 3);
  const buzz = BUZZWORDS.filter((b) => new RegExp(`(?<![a-z])${esc(b)}(?![a-z])`, "i").test(text));
  check("content", "buzzwords", "No clichés", grade(buzz.length, 1, 4), buzz.length ? `Clichés: ${quote(buzz)}.` : "No overused buzzwords.",
    "Cut self-descriptions like “hard-working” or “team player” and prove them with an example instead.", 2);
  const openers = new Map<string, number>();
  for (const b of bullets) { const w = firstWord(b.text); if (isActionVerb(w)) openers.set(w, (openers.get(w) ?? 0) + 1); }
  const repeated = [...openers].filter(([, n]) => n >= 3).map(([w, n]) => `${capitalize(w)} ×${n}`);
  if (repeated.length) check("content", "verb-variety", "Varied verbs", "warn", `Same opening verb used repeatedly: ${repeated.join(", ")}.`, "Vary your verbs — e.g. Built, Engineered, Implemented, Shipped, Launched.", 1);
  const longBullets = bullets.filter((b) => wordList(b.text).length > 35).length;
  if (bullets.length) check("content", "bullet-length", "Concise bullets", longBullets >= 2 ? "warn" : "pass", longBullets ? `${plural(longBullets, "bullet")} over 35 words.` : "Bullets are a readable length.", "Keep bullets to one or two lines (15–30 words).", 2);
  const past = bullets.filter((b) => isPast(firstWord(b.text))).length;
  const present = bullets.filter((b) => isPresent(firstWord(b.text))).length;
  if (past >= 2 && present >= 2 && Math.min(past, present) / (past + present) >= 0.25) {
    check("content", "tense", "Consistent tense", "warn", `${past} bullets are in the past tense and ${present} in the present.`, "Use the past tense (“Built”, “Led”) for finished work and present tense only for your current role.", 2);
  }
  const ended = bullets.filter((b) => /[.!]$/.test(b.text)).length;
  if (bullets.length >= 4 && ended && ended !== bullets.length && Math.min(ended, bullets.length - ended) / bullets.length >= 0.25) {
    check("content", "bullet-punctuation", "Consistent punctuation", "warn", `${ended} of ${bullets.length} bullets end with a full stop.`, "End all bullets the same way — all with full stops or none.", 1);
  }
  if (has("skills")) {
    const items = listedSkills;
    check("content", "skills-count", "Skills listed", items.length < 5 ? "warn" : items.length > 40 ? "warn" : "pass", `${plural(items.length, "skill")} listed.`,
      items.length < 5 ? "List at least 8–15 relevant skills: languages, frameworks, tools and platforms." : "Trim the list to the 15–25 skills most relevant to the jobs you want.", 2);
  }
  // Skills only listed are a claim; the ones used in a role or project are evidence.
  const skillsText = maskLinks(sectionText("skills")), workMasked = maskLinks(workText);
  const claimed = SKILLS.filter((s) => !s.soft && countAliases(skillsText, s.aliases) > 0);
  if (claimed.length >= 3) {
    const shown = claimed.filter((s) => countAliases(workMasked, s.aliases) > 0), share = shown.length / claimed.length;
    check("content", "skills-shown", "Skills backed by your work", share >= 0.4 ? "pass" : share >= 0.2 ? "warn" : "fail",
      `${shown.length} of ${claimed.length} listed skills appear in your experience or projects.`,
      `Show where you used them: name the skill in the project or role. Not shown yet: ${quote(claimed.filter((s) => !shown.includes(s)).map((s) => s.name), 6)}.`, 4, Math.min(1, share / 0.4));
  }
  const personal = PERSONAL_DETAILS.filter((p) => p.pattern.test(text)).map((p) => p.label);
  if (personal.length) check("content", "personal", "No personal details", "warn", `Includes ${personal.join(", ")}.`, "Remove personal details such as date of birth, gender, marital status, religion and parents' names — they aren't needed and can introduce bias.", 2);
  const filler = [/\bhereby declare\b/i.test(text) && "a declaration", /\breferences (are )?available\b/i.test(text) && "“references available on request”"].filter(Boolean) as string[];
  if (filler.length) check("content", "filler", "No filler sections", "warn", `Includes ${filler.join(" and ")}.`, "Remove it — recruiters and ATS ignore it, and it takes space from your achievements.", 1);
  const datesText = `${sectionText("experience")}\n${sectionText("education")}`;
  if (has("experience") && !/\b(19|20)\d{2}\b/.test(sectionText("experience"))) {
    check("content", "dates", "Dates on experience", "warn", "No dates found in the Experience section.", "Add start and end dates to every role, e.g. “Jan 2025 – Jun 2025”.", 2);
  } else if (datesText.trim()) {
    const styles = [/\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\.?\s+(19|20)\d{2}\b/i, /\b(january|february|march|april|june|july|august|september|october|november|december)\s+(19|20)\d{2}\b/i, /\b(0?[1-9]|1[0-2])[/-](19|20)\d{2}\b/]
      .filter((re) => re.test(datesText)).length;
    if (styles > 1) check("content", "dates", "Consistent date format", "warn", "Dates use more than one format (e.g. “Jan 2024” and “01/2024”).", "Use one date format everywhere, e.g. “Jan 2024 – Jun 2024”.", 1);
  }

  // ── Grammar & spelling
  const issues = findGrammarIssues(text, masked, bullets, summary);
  const issueCounts: Record<IssueType, number> = { spelling: 0, grammar: 0, capitalization: 0, punctuation: 0, style: 0 };
  for (const i of issues) issueCounts[i.type]++;
  const examples = (type: IssueType) => quote([...new Set(issues.filter((i) => i.type === type).map((i) => i.found))], 3);
  // Few mistakes in little text says little.
  if (words < 150) check("grammar", "sample", "Enough text to check", words < 80 ? "fail" : "warn", `Only ${plural(words, "word")} to check.`, "Add detail to your experience and projects. With so little text, having no mistakes doesn't say much.", 8, words / 150);
  check("grammar", "spelling", "Spelling", grade(issueCounts.spelling, 1, 3), issueCounts.spelling ? `${plural(issueCounts.spelling, "possible misspelling")}: ${examples("spelling")}.` : "No common misspellings found.", "Correct the words listed under Grammar & spelling — typos are the first thing recruiters notice.", 5);
  check("grammar", "grammar", "Grammar", grade(issueCounts.grammar, 1, 3), issueCounts.grammar ? `${plural(issueCounts.grammar, "grammar issue")}: ${examples("grammar")}.` : "No grammar issues found.", "Fix the repeated words, articles (a/an) and capitalisation listed under Grammar & spelling.", 4);
  check("grammar", "capitalization", "Capitalisation", grade(issueCounts.capitalization, 1, 4), issueCounts.capitalization ? `${plural(issueCounts.capitalization, "capitalisation issue")}: ${examples("capitalization")}.` : "Technology names and bullets are capitalised correctly.", "Write technology names the official way (JavaScript, GitHub, MySQL) and start bullets with a capital letter.", 3);
  check("grammar", "punctuation", "Punctuation & spacing", grade(issueCounts.punctuation, 1, 4), issueCounts.punctuation ? `${plural(issueCounts.punctuation, "punctuation issue")}.` : "No punctuation or spacing issues found.", "Put one space after commas, none before them, and avoid doubled punctuation.", 2);
  check("grammar", "style", "Professional tone", grade(issueCounts.style, 1, 4), issueCounts.style ? `${plural(issueCounts.style, "style issue")} (first person, passive voice or very long sentences).` : "Written in a direct, professional style.", "Drop “I/my”, use active verbs, and keep sentences short.", 3);

  // ── Job match
  let match: (JobMatch & { stuffed: string[] }) | undefined;
  if (job) {
    match = matchJob(job, masked);
    const missing = match.keywords.filter((k) => !k.found);
    const found = match.keywords.length - missing.length;
    const share = match.keywords.length ? match.keywords.filter((k) => k.found).reduce((n, k) => n + k.weight, 0) / match.keywords.reduce((n, k) => n + k.weight, 0) : 1;
    check("match", "keywords", "Keyword match", share >= 0.75 ? "pass" : share >= 0.5 ? "warn" : "fail",
      match.keywords.length ? `${found} of ${match.keywords.length} job keywords found on your resume.` : "The job description lists no recognisable skills or keywords.",
      `Add the missing keywords you genuinely have — in your Skills section and in a bullet that shows you using them: ${quote(missing.map((k) => k.name), 8)}.`, 6, share);
    const required = match.keywords.filter((k) => k.kind === "required");
    if (required.length) {
      const miss = required.filter((k) => !k.found);
      check("match", "required", "Required skills", miss.length === 0 ? "pass" : miss.length / required.length <= 0.34 ? "warn" : "fail",
        miss.length ? `Missing ${miss.length} of ${required.length} required skills: ${quote(miss.map((k) => k.name), 6)}.` : `All ${required.length} required skills appear on your resume.`,
        "Required skills are the first filter an ATS applies. If you have them, name them exactly as the job writes them.", 4, (required.length - miss.length) / required.length);
    }
    check("match", "title", "Job title", match.title.status === "full" ? "pass" : match.title.status === "partial" ? "warn" : "fail",
      match.title.status === "full" ? `Your resume mentions “${job.title}”.` : match.title.status === "partial" ? `Your resume mentions part of the title (${match.title.matchedWords.join(", ")}).` : `“${job.title}” doesn't appear on your resume.`,
      `Use the job title “${job.title}” in your headline or summary, if it honestly fits — recruiters search by title.`, 0); // shown as advice; not scored
    if (match.stuffed.length) check("match", "stuffing", "Natural keyword use", "warn", `Repeated many times: ${quote(match.stuffed)}.`, "Mention each skill where you used it; repeating it over and over looks like keyword stuffing.", 1);

    // ── Education & experience (10% of the job score)
    if (match.education) check("background", "education", "Education requirement", match.education.found ? "pass" : "fail",
      match.education.found ? `Matches a required degree (${match.education.required.join(", ")}).` : `The job asks for ${match.education.required.join(" / ")}, which isn't written on your resume.`,
      "Write your degree exactly as the job lists it (e.g. “B.E.” or “B.Tech”), next to your branch and year.", 1);
    else check("background", "education", "Education", has("education") ? "pass" : "fail", has("education") ? "Education section found." : "No Education section.",
      "Add an “Education” section with degree, institution, year and CGPA.", 1);
    const minYears = job.experienceMin ?? 0;
    // The years are read from the dates; without dates, an Experience section is taken at its word.
    const years = has("experience") ? yearsOfExperience(sectionText("experience"), now) : null;
    const expStatus: CheckStatus = minYears > 0 && years !== null ? (years >= minYears ? "pass" : years >= minYears / 2 ? "warn" : "fail") : has("experience") ? "pass" : has("projects") ? (minYears > 0 ? "warn" : "pass") : "fail";
    check("background", "job-experience", "Experience for this job", expStatus,
      minYears > 0
        ? (years !== null ? `Your dates add up to ${plural(years, "year")}. The job asks for ${plural(minYears, "year")} or more.` : has("experience") ? `Experience section found. The job asks for ${plural(minYears, "year")} or more.` : `The job asks for ${plural(minYears, "year")} of experience, and there's no Experience section.`)
        : (has("experience") || has("projects") ? "Experience or projects found — enough for a fresher role." : "No Experience or Projects section."),
      minYears > 0 ? "List internships and jobs under an “Experience” heading with start and end dates, so the years are clear." : "Add projects or internships that show you using the job's skills.", 1);
  }

  // ── Scores
  const categoryScore = (key: CategoryKey) => {
    const list = checks.filter((c) => c.category === key);
    const total = list.reduce((n, c) => n + c.weight, 0);
    return total ? Math.round((100 * list.reduce((n, c) => n + c.weight * (c.credit ?? CREDIT[c.status]), 0)) / total) : 100;
  };
  // What a recruiter can't do without holds the resume's own score down, however tidy the rest is.
  const absent = [!filled.work && "no experience or projects described", !filled.education && "no education details", !filled.skills && "no skills listed", !contact.email && "no email", !contact.phone && "no phone number"].filter(Boolean) as string[];
  const limits: [number, string][] = [
    ...(absent.length ? [[absent.length === 1 ? 69 : absent.length === 2 ? 55 : 45, absent.join(", ")] as [number, string]] : []),
    ...(words < 80 ? [[45, `only ${words} words`] as [number, string]] : words < 150 ? [[64, `only ${words} words`] as [number, string]] : []),
  ];
  const limit = limits.sort((a, b) => a[0] - b[0])[0];
  let held: string | undefined;
  const overall = (weights: Partial<Record<CategoryKey, number>>) => {
    const entries = Object.entries(weights) as [CategoryKey, number][];
    const sum = entries.reduce((n, [, w]) => n + w, 0);
    let s = Math.round(entries.reduce((n, [k, w]) => n + w * categoryScore(k), 0) / sum);
    // Nothing else matters if the ATS can't read the text.
    if (words < 30 || (input.kind === "pdf" && input.pages && input.layout.scannedPages >= input.pages)) s = Math.min(s, 20);
    // A resume can be perfectly extractable while its main work descriptions are meaningless.
    if (severeContentProblem) s = Math.min(s, 49);
    if (weights === BASE_WEIGHTS && limit && s > limit[0]) { s = limit[0]; held = `Held at ${limit[0]}: ${limit[1]}.`; }
    if (notResume) s = 0;
    return s;
  };
  const weights = job ? JOB_WEIGHTS : BASE_WEIGHTS;
  const score = overall(weights);
  const baseScore = overall(BASE_WEIGHTS);
  // With a job, the resume-quality categories are still listed (weight 0: not part of the job score).
  const categories = (Object.entries(weights) as [CategoryKey, number][])
    .concat(job ? (Object.keys(BASE_WEIGHTS) as CategoryKey[]).map((k) => [k, 0] as [CategoryKey, number]) : [])
    .map(([key, weight]) => ({ key, label: CATEGORY_LABEL[key], score: categoryScore(key), weight }));

  // ── Prioritised fixes: biggest score gain first (resume-quality fixes keep their usual weight)
  const fixWeights = { ...BASE_WEIGHTS, ...weights };
  const catTotals = Object.fromEntries(categories.map((c) => [c.key, checks.filter((x) => x.category === c.key).reduce((n, x) => n + x.weight, 0)]));
  const suggestions = checks
    .filter((c) => c.status !== "pass" && c.fix)
    .map((c) => ({ c, gain: ((fixWeights[c.category] ?? 0) * c.weight * (1 - (c.credit ?? CREDIT[c.status]))) / (catTotals[c.category] || 1) }))
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 12)
    .map(({ c, gain }) => ({ id: c.id, title: c.label, detail: `${c.detail} ${c.fix}`, category: c.category, priority: (gain >= 4 ? "high" : gain >= 1.5 ? "medium" : "low") as "high" | "medium" | "low" }));

  const rewrites = bullets.map((b) => rewriteBullet(b.text)).filter((r): r is BulletRewrite => !!r)
    .sort((a, b) => b.reasons.length - a.reasons.length).slice(0, 8);

  return {
    checkedAt: now.toISOString(),
    resume: { id: meta.id, name: meta.name, fileType: input.kind === "pdf" ? "PDF" : "DOCX", pages: input.pages, words, sizeKb: Math.round(input.sizeBytes / 1024) },
    score,
    baseScore,
    held: notResume ? undefined : held,
    notResume: notResume ?? undefined,
    label: notResume ? "Not a resume" : scoreLabel(score),
    categories,
    checks,
    suggestions,
    issues: issues.sort((a, b) => a.positions[0]! - b.positions[0]!).slice(0, 80),
    issueCounts,
    bullets: { total: bullets.length, quantified, actionVerb: verbStarts, rewrites },
    sections: Object.entries(SECTION_HEADINGS).filter(([k]) => k !== "activities").map(([key, { label }]) => ({ key, label, found: has(key), heading: sections.find((s) => s.key === key)?.heading })),
    unknownHeadings: unknown,
    contact,
    skillsFound,
    match: match && { score, job: match.job, keywords: match.keywords, title: match.title, education: match.education, experienceMin: match.experienceMin },
    text,
  };
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { RESUME_KIND_IDS, RESUME_PAGE, RESUME_TEMPLATE_IDS, type ResumeFontWeight, type ResumeKind, type ResumeLayout, type ResumeOp, type ResumePreviews, type ResumeTemplateId } from "./resume-templates";

/**
 * Resume Builder PDFs, set in Inter. Every template lays out the same content through one writer; a
 * Theme holds what differs. Text is real text in reading order, so ATS checks can parse it.
 * `layoutResume` works out where everything goes; the PDF and the on-screen preview both draw that
 * layout, so they always match.
 */

export type ResumeData = {
  fullName: string; headline?: string | null; email: string; phone?: string | null; location?: string | null; links?: string | null; summary?: string | null;
  skills: string[];
  education: { degree: string; institution: string; fieldOfStudy?: string | null; startYear?: number | null; endYear?: number | null; grade?: string | null }[];
  experience: { title: string; company: string; location?: string | null; period: string; description?: string | null }[];
  projects: { title: string; description?: string | null; skills: string[]; links?: string }[];
  certifications: { name: string; issuer?: string | null; year?: string }[];
  achievements: { title: string; description?: string | null }[];
};

const BLACK = "#000000", WHITE = "#ffffff", NAVY = "#01216f";

/** `accent` colours the headings and the lines between sections. */
type Theme = { header: "split" | "band"; accent: string };
const THEMES: Record<ResumeTemplateId, Theme> = {
  classic: { header: "split", accent: BLACK },
  modern: { header: "band", accent: NAVY },
};

type Fonts = Record<ResumeFontWeight, PDFFont>;
const INTER = { regular: "Regular", medium: "Medium", semibold: "SemiBold", bold: "Bold" } as const;

// Inter is shipped in data/fonts (SIL Open Font License; see Inter-LICENSE.txt there).
let fontFiles: Promise<Record<ResumeFontWeight, Uint8Array>> | null = null;
function interFiles() {
  fontFiles ??= (async () => {
    const dir = path.join(process.cwd(), "data", "fonts");
    const read = (k: ResumeFontWeight) => readFile(path.join(dir, `Inter-${INTER[k]}.ttf`));
    const [regular, medium, semibold, bold] = await Promise.all([read("regular"), read("medium"), read("semibold"), read("bold")]);
    return { regular, medium, semibold, bold };
  })().catch((e) => { fontFiles = null; throw e; });
  return fontFiles;
}

async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  const files = await interFiles();
  const embed = (k: ResumeFontWeight) => doc.embedFont(files[k], { subset: true });
  return { regular: await embed("regular"), medium: await embed("medium"), semibold: await embed("semibold"), bold: await embed("bold") };
}

// Fonts used only to measure text. They belong to a document that is never saved.
let measuring: Promise<Fonts> | null = null;
function measuringFonts() {
  return (measuring ??= PDFDocument.create().then(embedFonts).catch((e) => { measuring = null; throw e; }));
}

// ───────── Links ─────────

/** Splits the free-text "links" field into separate links. */
function splitLinks(s?: string | null) {
  return (s ?? "").split(/\s*[|,·\n]\s*|\s{2,}|\s+(?=https?:\/\/)/).map((l) => l.trim()).filter(Boolean);
}

/** The address a link should open, if the text is one (a URL, a bare domain path or an email). */
function hrefFor(text: string) {
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(text)) return `https://${text}`;
  return undefined;
}

// ───────── Layout ─────────

type Contact = { text: string; href?: string };
type TextOptions = { font?: ResumeFontWeight; size?: number; color?: string; href?: string };
const SIZE = 10, SMALL = 9.5, GAP = 4;

class ResumeWriter {
  readonly pages: ResumeLayout = [];
  y = 0;
  readonly left = 48;
  readonly right = RESUME_PAGE.width - 48;
  readonly width = this.right - this.left;
  private readonly glyphs: Set<number>;
  /** Word widths at size 1. Measuring is slow, and wrapping needs the width of every word. */
  private readonly words = new Map<string, number>();
  private sections = 0;

  constructor(readonly f: Fonts, readonly t: Theme) {
    this.glyphs = new Set(f.regular.getCharacterSet());
    this.newPage();
  }
  newPage() { this.pages.push([]); this.y = RESUME_PAGE.height - 48; }
  ensure(h: number) { if (this.y - h < 48) this.newPage(); }
  measure(text: string, font: ResumeFontWeight, size: number) { return this.f[font].widthOfTextAtSize(text, size); }
  private wordWidth(word: string, font: ResumeFontWeight, size: number) {
    const key = `${font} ${word}`;
    let w = this.words.get(key);
    if (w === undefined) this.words.set(key, (w = this.measure(word, font, 1)));
    return w * size;
  }

  /** Keeps only characters Inter can draw, so nothing renders as an empty box. */
  clean(s: string) {
    return [...s.replace(/\r\n?/g, "\n").replace(/\t/g, " ")].filter((ch) => ch === "\n" || this.glyphs.has(ch.codePointAt(0)!)).join("");
  }
  wrap(text: string, font: ResumeFontWeight, size: number, maxWidth: number) {
    const lines: string[] = [];
    const space = this.wordWidth(" ", font, size);
    for (const para of this.clean(text).split("\n")) {
      let line = "", lineWidth = 0;
      for (let word of para.split(/\s+/).filter(Boolean)) {
        let width = this.wordWidth(word, font, size);
        if (line && lineWidth + space + width <= maxWidth) { line += ` ${word}`; lineWidth += space + width; continue; }
        if (line) lines.push(line);
        // A word wider than the line (a long URL) is cut to fit instead of running off the page.
        while (width > maxWidth && word.length > 1) {
          let n = Math.min(word.length - 1, Math.ceil((word.length * maxWidth) / width) + 2);
          while (n > 1 && this.measure(word.slice(0, n), font, size) > maxWidth) n--;
          lines.push(word.slice(0, n));
          word = word.slice(n);
          width = this.measure(word, font, size);
        }
        line = word;
        lineWidth = width;
      }
      if (line) lines.push(line);
    }
    return lines;
  }
  draw(text: string, x: number, y: number, { font = "regular", size = SIZE, color = BLACK, href }: TextOptions = {}) {
    if (text) this.pages.at(-1)!.push({ kind: "text", text, x, y, width: this.measure(text, font, size), size, font, color, ...(href ? { href } : {}) });
  }
  divider(height = 0.75) {
    this.pages.at(-1)!.push({ kind: "rect", x: this.left, y: this.y - height / 2, width: this.width, height, color: this.t.accent });
  }

  text(t: string, { font = "regular", size = SIZE, gap = GAP, color }: TextOptions & { gap?: number } = {}) {
    for (const line of this.wrap(t, font, size, this.width)) {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.left, this.y, { font, size, color });
      this.y -= gap;
    }
  }
  bullet(t: string) {
    const indent = 12;
    this.wrap(t, "regular", SIZE, this.width - indent).forEach((line, i) => {
      this.ensure(SIZE + GAP);
      this.y -= SIZE;
      if (i === 0) this.draw(this.glyphs.has(0x2022) ? "\u2022" : "-", this.left + 2, this.y);
      this.draw(line, this.left + indent, this.y);
      this.y -= GAP;
    });
  }
  /** Bold title on the left, dates on the right of the same line. */
  row(left: string, right?: string | null) {
    const size = 10.5;
    const r = right ? this.clean(right) : "";
    const rw = r ? this.measure(r, "medium", SMALL) : 0;
    this.ensure(size + GAP + 14);
    this.wrap(left, "semibold", size, this.width - (rw ? rw + 16 : 0)).forEach((line, i) => {
      this.ensure(size + GAP);
      this.y -= size;
      this.draw(line, this.left, this.y, { font: "semibold", size });
      if (i === 0 && r) this.draw(r, this.right - rw, this.y, { font: "medium", size: SMALL });
      this.y -= GAP;
    });
  }
  /** Contacts or links side by side, separated by bars, each one clickable; they wrap between items. */
  inline(items: Contact[], { gap = GAP, color }: { gap?: number; color?: string } = {}) {
    const bar = "  |  ", wide = (s: string) => this.measure(s, "regular", SMALL);
    const lines: Contact[][] = [];
    let used = 0;
    for (const { text, href } of items)
      for (const part of this.wrap(text, "regular", SMALL, this.width)) {
        const w = wide(part);
        if (lines.length && used + wide(bar) + w <= this.width) { lines.at(-1)!.push({ text: part, href }); used += wide(bar) + w; }
        else { lines.push([{ text: part, href }]); used = w; }
      }
    for (const line of lines) {
      this.ensure(SMALL + gap);
      this.y -= SMALL;
      let x = this.left;
      line.forEach((c, i) => {
        if (i > 0) { this.draw(bar, x, this.y, { size: SMALL, color }); x += wide(bar); }
        this.draw(c.text, x, this.y, { size: SMALL, color, href: c.href });
        x += wide(c.text);
      });
      this.y -= gap;
    }
  }
  /** A section's heading, with a line above it that separates it from the section before. */
  heading(t: string) {
    if (this.sections++ > 0) {
      // Keep a heading with at least the first lines of its section. A new page needs no line at its top.
      if (this.y - 72 < 48) { this.newPage(); this.y += 12; }
      else { this.y -= 10; this.divider(); this.y -= 2; }
    }
    this.y -= 23;
    this.draw(t.toUpperCase(), this.left, this.y, { font: "bold", size: 11, color: this.t.accent });
    this.y -= 8;
  }

  /** Email, phone, address and links, without the https:// that only takes up room. */
  contacts(d: ResumeData): Contact[] {
    return [d.email, d.phone, d.location, ...splitLinks(d.links)].map((c) => (c ? this.clean(c).trim() : "")).filter(Boolean)
      .map((c) => ({ text: c.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), href: hrefFor(c) }));
  }

  header(d: ResumeData) {
    if (this.t.header === "band") this.bandHeader(d);
    else this.splitHeader(d);
  }
  /** Name and designation on the left; email, phone, address and links stacked on the right. */
  private splitHeader(d: ResumeData) {
    const top = this.y, big = 26, mid = 13;
    const contact = this.contacts(d).flatMap((c) => this.wrap(c.text, "regular", SMALL, this.width * 0.48).map((text) => ({ text, href: c.href, width: this.measure(text, "regular", SMALL) })));
    const leftWidth = this.width - Math.max(0, ...contact.map((c) => c.width)) - 24;

    let y = top;
    for (const line of this.wrap(d.fullName, "bold", big, leftWidth)) { y -= big; this.draw(line, this.left, y, { font: "bold", size: big }); y -= 4; }
    if (d.headline) {
      y -= 4;
      for (const line of this.wrap(d.headline, "medium", mid, leftWidth)) { y -= mid; this.draw(line, this.left, y, { font: "medium", size: mid }); y -= 4; }
    }

    let ry = top - 2;
    for (const c of contact) {
      ry -= SMALL;
      this.draw(c.text, this.right - c.width, ry, { size: SMALL, href: c.href });
      ry -= 5;
    }

    this.y = Math.min(y, ry) - 10;
    this.divider(1.25);
    this.y -= 2;
  }
  /** A navy band across the page with the name, designation and contacts in white. */
  private bandHeader(d: ResumeData) {
    this.y = RESUME_PAGE.height - 36;
    this.text(d.fullName, { font: "bold", size: 26, gap: 6, color: WHITE });
    if (d.headline) this.text(d.headline, { font: "medium", size: 13, gap: 8, color: WHITE });
    this.y -= 4;
    this.inline(this.contacts(d), { color: WHITE, gap: 5 });
    // The band's height depends on how the text wraps, so it is added last, underneath the text.
    const bottom = this.y - 14;
    this.pages[0]!.unshift({ kind: "rect", x: 0, y: bottom, width: RESUME_PAGE.width, height: RESUME_PAGE.height - bottom, color: this.t.accent });
    this.y = bottom - 6;
  }
}

type SectionName = "skills" | "experience" | "projects" | "education" | "certifications" | "achievements";
const SECTION_ORDER: Record<ResumeKind, SectionName[]> = {
  cv: ["education", "skills", "projects", "experience", "certifications", "achievements"],
  resume: ["skills", "experience", "projects", "education", "certifications", "achievements"],
};

/** Each writes its section, or nothing when it is empty. */
const SECTIONS: Record<SectionName, (w: ResumeWriter, d: ResumeData) => void> = {
  skills(w, d) {
    if (d.skills.length) { w.heading("Skills"); w.text(d.skills.join(", ")); }
  },
  experience(w, d) {
    if (!d.experience.length) return;
    w.heading("Experience");
    d.experience.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.title} - ${e.company}`, e.period);
      if (e.location) w.text(e.location, { size: SMALL, font: "medium" });
      if (e.description) w.text(e.description);
    });
  },
  projects(w, d) {
    if (!d.projects.length) return;
    w.heading("Projects");
    d.projects.forEach((p, i) => {
      if (i > 0) w.y -= 6;
      w.row(p.title);
      if (p.description) w.text(p.description);
      if (p.skills.length) w.text(`Tech: ${p.skills.join(", ")}`, { size: SMALL, font: "medium" });
      w.inline(splitLinks(p.links).map((l) => ({ text: l, href: hrefFor(l) })));
    });
  },
  education(w, d) {
    if (!d.education.length) return;
    w.heading("Education");
    d.education.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, [e.startYear, e.endYear].filter(Boolean).join(" - "));
      w.text([e.institution, e.grade ? `Grade: ${e.grade}` : null].filter(Boolean).join("  |  "), { size: SMALL });
    });
  },
  certifications(w, d) {
    if (!d.certifications.length) return;
    w.heading("Certifications");
    for (const c of d.certifications) w.bullet(`${c.name}${c.issuer ? ` (${c.issuer}${c.year ? `, ${c.year}` : ""})` : ""}`);
  },
  achievements(w, d) {
    if (!d.achievements.length) return;
    w.heading("Achievements");
    for (const a of d.achievements) w.bullet(`${a.title}${a.description ? `: ${a.description}` : ""}`);
  },
};

/** Where every piece of text goes, page by page, for a template. */
export async function layoutResume(d: ResumeData, template: ResumeTemplateId = "classic", kind: ResumeKind = "resume"): Promise<ResumeLayout> {
  const w = new ResumeWriter(await measuringFonts(), THEMES[template]);
  w.header(d);
  if (d.summary) { w.heading("Summary"); w.text(d.summary); }
  for (const name of SECTION_ORDER[kind]) SECTIONS[name](w, d);
  return w.pages;
}

/** The same details laid out as a CV and as a resume, in every template. */
export async function layoutAllTemplates(d: ResumeData): Promise<ResumePreviews> {
  const byTemplate = async (kind: ResumeKind) => Object.fromEntries(await Promise.all(RESUME_TEMPLATE_IDS.map(async (id) => [id, await layoutResume(d, id, kind)] as const)));
  return Object.fromEntries(await Promise.all(RESUME_KIND_IDS.map(async (kind) => [kind, await byTemplate(kind)] as const))) as ResumePreviews;
}

// ───────── PDF ─────────

const pdfColor = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));

/** A clickable area over text (email, GitHub, portfolio...). */
function addLink(doc: PDFDocument, page: PDFPage, op: Extract<ResumeOp, { kind: "text" }>, href: string) {
  const { context } = doc;
  const ref = context.register(context.obj({
    Type: "Annot", Subtype: "Link", Rect: [op.x, op.y - op.size * 0.25, op.x + op.width, op.y + op.size], Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(href.replace(/[\\()]/g, "\\$&")) },
  }));
  const annots = page.node.lookup(PDFName.of("Annots"));
  if (annots instanceof PDFArray) annots.push(ref);
  else page.node.set(PDFName.of("Annots"), context.obj([ref]));
}

export async function generateResumePdf(d: ResumeData, template: ResumeTemplateId = "classic", kind: ResumeKind = "resume") {
  const layout = await layoutResume(d, template, kind);
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  doc.setTitle(`${d.fullName} - ${kind === "cv" ? "CV" : "Resume"}`);
  for (const ops of layout) {
    const page = doc.addPage([RESUME_PAGE.width, RESUME_PAGE.height]);
    for (const op of ops) {
      if (op.kind === "rect") { page.drawRectangle({ x: op.x, y: op.y, width: op.width, height: op.height, color: pdfColor(op.color) }); continue; }
      page.drawText(op.text, { x: op.x, y: op.y, size: op.size, font: fonts[op.font], color: pdfColor(op.color) });
      if (op.href) addLink(doc, page, op, op.href);
    }
  }
  return Buffer.from(await doc.save());
}

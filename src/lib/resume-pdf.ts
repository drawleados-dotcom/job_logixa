import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ResumeTemplateId } from "./resume-templates";

/**
 * Resume Builder PDFs, set in Inter. Every template draws the same content through one writer; a
 * Theme holds what differs. Text is real text, and each column is written from top to bottom, so ATS
 * checks can parse it.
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

type Fonts = { regular: PDFFont; medium: PDFFont; semibold: PDFFont; bold: PDFFont };
const WEIGHTS = { regular: "Regular", medium: "Medium", semibold: "SemiBold", bold: "Bold" } as const;
type Colour = ReturnType<typeof rgb>;
const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
const GREY = rgb(0.36, 0.39, 0.45);
const NAVY = rgb(0.004, 0.129, 0.435);

type Theme = {
  header: "split" | "band" | "centre" | "stacked";
  margin: number;
  /** Multiplies every text size and gap. */
  scale: number;
  /** Headings and their rule. */
  accent: Colour;
  rule: boolean;
};
const THEMES: Record<ResumeTemplateId, Theme> = {
  classic: { header: "split", margin: 48, scale: 1, accent: BLACK, rule: true },
  modern: { header: "band", margin: 48, scale: 1, accent: NAVY, rule: true },
  minimal: { header: "centre", margin: 60, scale: 1, accent: GREY, rule: false },
  compact: { header: "split", margin: 36, scale: 0.88, accent: BLACK, rule: true },
  sidebar: { header: "stacked", margin: 36, scale: 0.95, accent: NAVY, rule: false },
};
const SIDEBAR_WIDTH = 190;

// Inter is shipped in data/fonts (SIL Open Font License; see Inter-LICENSE.txt there).
let fontFiles: Promise<Record<keyof Fonts, Uint8Array>> | null = null;
function interFiles() {
  fontFiles ??= (async () => {
    const dir = path.join(process.cwd(), "data", "fonts");
    const read = (k: keyof Fonts) => readFile(path.join(dir, `Inter-${WEIGHTS[k]}.ttf`));
    const [regular, medium, semibold, bold] = await Promise.all([read("regular"), read("medium"), read("semibold"), read("bold")]);
    return { regular, medium, semibold, bold };
  })().catch((e) => { fontFiles = null; throw e; });
  return fontFiles;
}

/** Splits the free-text "links" field into separate links (one per line in the header). */
function splitLinks(s?: string | null) {
  return (s ?? "").split(/\s*[|,\u00b7\n]\s*|\s{2,}|\s+(?=https?:\/\/)/).map((l) => l.trim()).filter(Boolean);
}

type Contact = { text: string; href: string | null };

/** The address a link should open, if the text is one (a URL, a bare domain path or an email). */
function hrefFor(text: string) {
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(text)) return `https://${text}`;
  return null;
}

class ResumeWriter {
  page!: PDFPage;
  y = 0;
  /** The column being written. */
  left: number;
  right: number;
  colour = BLACK;
  accent: Colour;
  readonly pageWidth = 595;
  readonly pageHeight = 842;
  private pages: PDFPage[] = [];
  private readonly glyphs: Set<number>;

  constructor(private doc: PDFDocument, readonly f: Fonts, readonly t: Theme, private paintPage?: (page: PDFPage) => void) {
    this.glyphs = new Set(f.regular.getCharacterSet());
    this.left = t.margin;
    this.right = this.pageWidth - t.margin;
    this.accent = t.accent;
    this.newPage();
  }
  get width() { return this.right - this.left; }
  /** Moves to the next page, which already exists when an earlier column ran onto it. */
  newPage() {
    const next = this.page ? this.pages.indexOf(this.page) + 1 : 0;
    if (!this.pages[next]) {
      const page = this.doc.addPage([this.pageWidth, this.pageHeight]);
      this.paintPage?.(page);
      this.pages.push(page);
    }
    this.page = this.pages[next]!;
    this.y = this.pageHeight - this.t.margin;
  }
  /** Starts a column at the top of the first page. */
  column(left: number, right: number, colour: Colour, accent: Colour) {
    this.left = left; this.right = right; this.colour = colour; this.accent = accent;
    this.page = this.pages[0]!;
    this.y = this.pageHeight - this.t.margin;
  }
  ensure(h: number) { if (this.y - h < this.t.margin) this.newPage(); }

  /** Keeps only characters Inter can draw, so nothing renders as an empty box. */
  clean(s: string) {
    return [...s.replace(/\r\n?/g, "\n").replace(/\t/g, " ")].filter((ch) => ch === "\n" || this.glyphs.has(ch.codePointAt(0)!)).join("");
  }
  wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
    const fits = (s: string) => font.widthOfTextAtSize(s, size) <= maxWidth;
    const lines: string[] = [];
    for (const para of this.clean(text).split("\n")) {
      let line = "";
      for (let word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (fits(test)) { line = test; continue; }
        if (line) lines.push(line);
        // A word wider than the column (a long link) is broken across lines.
        while (!fits(word)) {
          const chars = [...word];
          let n = chars.length - 1;
          while (n > 1 && !fits(chars.slice(0, n).join(""))) n--;
          if (n < 1) break;
          lines.push(chars.slice(0, n).join(""));
          word = chars.slice(n).join("");
        }
        line = word;
      }
      if (line) lines.push(line);
    }
    return lines;
  }
  draw(s: string, x: number, baseline: number, font: PDFFont, size: number, { href, colour = this.colour }: { href?: string | null; colour?: Colour } = {}) {
    this.page.drawText(s, { x, y: baseline, size, font, color: colour });
    if (href) this.link(x, baseline, font.widthOfTextAtSize(s, size), size, href);
  }
  /** A clickable area over text (email, GitHub, portfolio...). */
  link(x: number, baseline: number, w: number, size: number, href: string) {
    const { context } = this.doc;
    const ref = context.register(context.obj({
      Type: "Annot", Subtype: "Link", Rect: [x, baseline - size * 0.25, x + w, baseline + size], Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(href) },
    }));
    const annots = this.page.node.lookup(PDFName.of("Annots"));
    if (annots instanceof PDFArray) annots.push(ref);
    else this.page.node.set(PDFName.of("Annots"), context.obj([ref]));
  }

  text(t: string, { font = this.f.regular, size = 10, gap = 4, indent = 0, href, colour }: { font?: PDFFont; size?: number; gap?: number; indent?: number; href?: string | null; colour?: Colour } = {}) {
    size *= this.t.scale; gap *= this.t.scale;
    for (const line of this.wrap(t, font, size, this.width - indent)) {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.left + indent, this.y, font, size, { href, colour });
      this.y -= gap;
    }
  }
  bullet(t: string) {
    const size = 10 * this.t.scale, gap = 4 * this.t.scale, indent = 12;
    this.wrap(t, this.f.regular, size, this.width - indent).forEach((line, i) => {
      this.ensure(size + gap);
      this.y -= size;
      if (i === 0) this.draw(this.glyphs.has(0x2022) ? "\u2022" : "-", this.left + 2, this.y, this.f.regular, size);
      this.draw(line, this.left + indent, this.y, this.f.regular, size);
      this.y -= gap;
    });
  }
  /** Bold title on the left, dates on the right of the same line. */
  row(left: string, right?: string | null) {
    const size = 10.5 * this.t.scale, gap = 4 * this.t.scale, rightSize = 9.5 * this.t.scale;
    const r = right ? this.clean(right) : "";
    const rw = r ? this.f.medium.widthOfTextAtSize(r, rightSize) : 0;
    const lines = this.wrap(left, this.f.semibold, size, this.width - (rw ? rw + 16 : 0));
    this.ensure(size + gap + 14);
    lines.forEach((line, i) => {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.left, this.y, this.f.semibold, size);
      if (i === 0 && r) this.draw(r, this.right - rw, this.y, this.f.medium, rightSize);
      this.y -= gap;
    });
  }
  /** Contacts or links side by side, separated by bars, each one clickable; they wrap between items. */
  inline(items: Contact[], { size = 9.5, centre = false, gap = 4, colour = this.colour } = {}) {
    size *= this.t.scale;
    const font = this.f.regular, bar = "  |  ";
    const wide = (s: string) => font.widthOfTextAtSize(s, size);
    const lines: Contact[][] = [];
    let used = 0;
    for (const { text, href } of items) {
      for (const part of this.wrap(text, font, size, this.width)) {
        const w = wide(part);
        if (lines.length && used + wide(bar) + w <= this.width) { lines[lines.length - 1]!.push({ text: part, href }); used += wide(bar) + w; }
        else { lines.push([{ text: part, href }]); used = w; }
      }
    }
    for (const line of lines) {
      this.ensure(size + gap);
      this.y -= size;
      const total = wide(line.map((c) => c.text).join(bar));
      let x = centre ? this.left + (this.width - total) / 2 : this.left;
      line.forEach((c, i) => {
        if (i > 0) { this.draw(bar, x, this.y, font, size, { colour }); x += wide(bar); }
        this.draw(c.text, x, this.y, font, size, { href: c.href, colour });
        x += wide(c.text);
      });
      this.y -= gap;
    }
  }
  divider(thickness = 0.75, colour = this.accent) {
    this.page.drawLine({ start: { x: this.left, y: this.y }, end: { x: this.right, y: this.y }, thickness, color: colour });
  }
  heading(t: string) {
    const k = this.t.scale;
    this.y -= 12 * k;
    this.ensure(48); // keep a heading with at least the first lines of its section
    const size = 11 * k;
    this.y -= size;
    this.draw(t.toUpperCase(), this.left, this.y, this.f.bold, size, { colour: this.accent });
    this.y -= 5 * k;
    if (this.t.rule) { this.divider(); this.y -= 7 * k; } else this.y -= 2 * k;
  }

  /** Email, phone, address and links, without the https:// that only takes up room. */
  contacts(d: ResumeData): Contact[] {
    return [d.email, d.phone, d.location, ...splitLinks(d.links)].map((c) => (c ? this.clean(c).trim() : "")).filter(Boolean)
      .map((c) => ({ text: c.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), href: hrefFor(c) }));
  }

  header(d: ResumeData) {
    if (this.t.header === "split") this.splitHeader(d);
    else if (this.t.header === "band") this.bandHeader(d);
    else if (this.t.header === "centre") this.centreHeader(d);
    else {
      this.text(d.fullName, { font: this.f.bold, size: 26, colour: this.accent });
      if (d.headline) this.text(d.headline, { font: this.f.medium, size: 12 });
    }
  }
  /** Name and designation on the left; email, phone, address and links stacked on the right. */
  private splitHeader(d: ResumeData) {
    const k = this.t.scale, top = this.y, big = 26 * k, mid = 13 * k;
    const contactSize = 9.5 * k, contactGap = 5 * k;
    const font = this.f.regular;
    const contact = this.contacts(d).flatMap((c) => this.wrap(c.text, font, contactSize, this.width * 0.48).map((text) => ({ text, href: c.href })));
    const contactWidth = Math.max(0, ...contact.map((c) => font.widthOfTextAtSize(c.text, contactSize)));
    const leftWidth = this.width - contactWidth - 24;

    let y = top;
    for (const line of this.wrap(d.fullName, this.f.bold, big, leftWidth)) { y -= big; this.draw(line, this.left, y, this.f.bold, big); y -= 4; }
    if (d.headline) {
      y -= 4;
      for (const line of this.wrap(d.headline, this.f.medium, mid, leftWidth)) { y -= mid; this.draw(line, this.left, y, this.f.medium, mid); y -= 4; }
    }

    let ry = top - 2;
    for (const c of contact) {
      ry -= contactSize;
      this.draw(c.text, this.right - font.widthOfTextAtSize(c.text, contactSize), ry, font, contactSize, { href: c.href });
      ry -= contactGap;
    }

    this.y = Math.min(y, ry) - 10 * k;
    this.divider(1.25);
    this.y -= 2;
  }
  /** A navy band across the page with the name, designation and contacts in white. */
  private bandHeader(d: ResumeData) {
    const write = (colour: Colour) => {
      this.y = this.pageHeight - 36;
      this.text(d.fullName, { font: this.f.bold, size: 26, gap: 6, colour });
      if (d.headline) this.text(d.headline, { font: this.f.medium, size: 13, gap: 8, colour });
      this.y -= 4;
      this.inline(this.contacts(d), { colour, gap: 5 });
    };
    // The band's height depends on how the text wraps, so write it once without drawing.
    const real = this.page, draw = this.draw;
    this.draw = () => {};
    write(WHITE);
    this.draw = draw;
    const bottom = this.y - 14;
    real.drawRectangle({ x: 0, y: bottom, width: this.pageWidth, height: this.pageHeight - bottom, color: this.accent });
    write(WHITE);
    this.y = bottom - 6;
  }
  private centreHeader(d: ResumeData) {
    const line = (t: string, font: PDFFont, size: number, colour: Colour) => {
      for (const l of this.wrap(t, font, size, this.width)) {
        this.y -= size;
        this.draw(l, this.left + (this.width - font.widthOfTextAtSize(l, size)) / 2, this.y, font, size, { colour });
        this.y -= 6;
      }
    };
    line(d.fullName, this.f.semibold, 24, BLACK);
    if (d.headline) line(d.headline, this.f.regular, 12, GREY);
    this.y -= 4;
    this.inline(this.contacts(d), { centre: true, gap: 5 });
    this.y -= 6;
    this.divider(0.5);
    this.y -= 4;
  }
}

/** One function per section; each writes nothing when the section is empty. */
const SECTIONS = {
  summary(w: ResumeWriter, d: ResumeData) { if (d.summary) { w.heading("Summary"); w.text(d.summary); } },
  skills(w: ResumeWriter, d: ResumeData) { if (d.skills.length) { w.heading("Skills"); w.text(d.skills.join(", ")); } },
  skillList(w: ResumeWriter, d: ResumeData) { if (d.skills.length) { w.heading("Skills"); for (const s of d.skills) w.bullet(s); } },
  contact(w: ResumeWriter, d: ResumeData) { w.heading("Contact"); for (const c of w.contacts(d)) w.text(c.text, { size: 9.5, gap: 5, href: c.href }); },
  experience(w: ResumeWriter, d: ResumeData) {
    if (!d.experience.length) return;
    w.heading("Experience");
    d.experience.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.title} - ${e.company}`, e.period);
      if (e.location) w.text(e.location, { size: 9.5, font: w.f.medium });
      if (e.description) w.text(e.description);
    });
  },
  projects(w: ResumeWriter, d: ResumeData) {
    if (!d.projects.length) return;
    w.heading("Projects");
    d.projects.forEach((p, i) => {
      if (i > 0) w.y -= 6;
      w.row(p.title);
      if (p.description) w.text(p.description);
      if (p.skills.length) w.text(`Tech: ${p.skills.join(", ")}`, { size: 9.5, font: w.f.medium });
      w.inline(splitLinks(p.links).map((l) => ({ text: w.clean(l), href: hrefFor(l) })));
    });
  },
  education(w: ResumeWriter, d: ResumeData) {
    if (!d.education.length) return;
    w.heading("Education");
    d.education.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, [e.startYear, e.endYear].filter(Boolean).join(" - "));
      w.text([e.institution, e.grade ? `Grade: ${e.grade}` : null].filter(Boolean).join("  |  "), { size: 9.5 });
    });
  },
  certifications(w: ResumeWriter, d: ResumeData) {
    if (!d.certifications.length) return;
    w.heading("Certifications");
    for (const c of d.certifications) w.bullet(`${c.name}${c.issuer ? ` (${c.issuer}${c.year ? `, ${c.year}` : ""})` : ""}`);
  },
  achievements(w: ResumeWriter, d: ResumeData) {
    if (!d.achievements.length) return;
    w.heading("Achievements");
    for (const a of d.achievements) w.bullet(`${a.title}${a.description ? `: ${a.description}` : ""}`);
  },
};

export async function generateResumePdf(d: ResumeData, template: ResumeTemplateId = "classic") {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const files = await interFiles();
  const f: Fonts = {
    regular: await doc.embedFont(files.regular, { subset: true }),
    medium: await doc.embedFont(files.medium, { subset: true }),
    semibold: await doc.embedFont(files.semibold, { subset: true }),
    bold: await doc.embedFont(files.bold, { subset: true }),
  };
  const theme = THEMES[template];
  const sidebar = template === "sidebar";
  const w = new ResumeWriter(doc, f, theme, sidebar ? (page) => page.drawRectangle({ x: 0, y: 0, width: SIDEBAR_WIDTH, height: 842, color: NAVY }) : undefined);
  doc.setTitle(`${w.clean(d.fullName)} - Resume`);

  const write = (...names: (keyof typeof SECTIONS)[]) => { for (const n of names) SECTIONS[n](w, d); };
  if (sidebar) {
    // The main column first, so the name comes first for anything reading the text.
    w.column(SIDEBAR_WIDTH + 24, w.pageWidth - theme.margin, BLACK, NAVY);
    w.header(d);
    write("summary", "experience", "projects", "education", "achievements");
    w.column(22, SIDEBAR_WIDTH - 16, WHITE, WHITE);
    write("contact", "skillList", "certifications");
  } else {
    w.header(d);
    write("summary", "skills", "experience", "projects", "education", "certifications", "achievements");
  }
  return Buffer.from(await doc.save());
}

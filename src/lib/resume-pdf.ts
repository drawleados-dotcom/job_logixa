import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * Resume Builder PDF: black text in Inter, a two-column header (name and designation on the
 * left; email, phone, address and links stacked on the right) and a divider under every
 * section heading. Text is real text in reading order, so ATS checks can parse it.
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
const BLACK = rgb(0, 0, 0);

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
  return (s ?? "").split(/\s*[|,\n]\s*|\s{2,}|\s+(?=https?:\/\/)/).map((l) => l.trim()).filter(Boolean);
}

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
  readonly margin = 48;
  readonly pageWidth = 595;
  readonly pageHeight = 842;
  private readonly glyphs: Set<number>;

  constructor(private doc: PDFDocument, readonly f: Fonts) {
    this.glyphs = new Set(f.regular.getCharacterSet());
    this.newPage();
  }
  get width() { return this.pageWidth - this.margin * 2; }
  get right() { return this.pageWidth - this.margin; }
  newPage() { this.page = this.doc.addPage([this.pageWidth, this.pageHeight]); this.y = this.pageHeight - this.margin; }
  ensure(h: number) { if (this.y - h < this.margin) this.newPage(); }

  /** Keeps only characters Inter can draw, so nothing renders as an empty box. */
  clean(s: string) {
    return [...s.replace(/\r\n?/g, "\n").replace(/\t/g, " ")].filter((ch) => ch === "\n" || this.glyphs.has(ch.codePointAt(0)!)).join("");
  }
  wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
    const lines: string[] = [];
    for (const para of this.clean(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(test, size) > maxWidth && line) { lines.push(line); line = word; }
        else line = test;
      }
      if (line) lines.push(line);
    }
    return lines;
  }
  draw(s: string, x: number, baseline: number, font: PDFFont, size: number, href?: string | null) {
    this.page.drawText(s, { x, y: baseline, size, font, color: BLACK });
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

  text(t: string, { font = this.f.regular, size = 10, gap = 4, indent = 0 } = {}) {
    for (const line of this.wrap(t, font, size, this.width - indent)) {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.margin + indent, this.y, font, size);
      this.y -= gap;
    }
  }
  bullet(t: string) {
    const size = 10, gap = 4, indent = 12;
    const lines = this.wrap(t, this.f.regular, size, this.width - indent);
    lines.forEach((line, i) => {
      this.ensure(size + gap);
      this.y -= size;
      if (i === 0) this.draw(this.glyphs.has(0x2022) ? "•" : "-", this.margin + 2, this.y, this.f.regular, size);
      this.draw(line, this.margin + indent, this.y, this.f.regular, size);
      this.y -= gap;
    });
  }
  /** Bold title on the left, dates on the right of the same line. */
  row(left: string, right?: string | null) {
    const size = 10.5, gap = 4, rightSize = 9.5;
    const r = right ? this.clean(right) : "";
    const rw = r ? this.f.medium.widthOfTextAtSize(r, rightSize) : 0;
    const lines = this.wrap(left, this.f.semibold, size, this.width - (rw ? rw + 16 : 0));
    this.ensure(size + gap + 14);
    lines.forEach((line, i) => {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.margin, this.y, this.f.semibold, size);
      if (i === 0 && r) this.draw(r, this.right - rw, this.y, this.f.medium, rightSize);
      this.y -= gap;
    });
  }
  /** Links on one line, separated by bars, each one clickable. */
  links(items: string[], size = 9.5) {
    if (!items.length) return;
    this.ensure(size + 4);
    this.y -= size;
    let x = this.margin;
    items.forEach((raw, i) => {
      const item = this.clean(raw);
      if (i > 0) { this.draw("  |  ", x, this.y, this.f.regular, size); x += this.f.regular.widthOfTextAtSize("  |  ", size); }
      this.draw(item, x, this.y, this.f.regular, size, hrefFor(item));
      x += this.f.regular.widthOfTextAtSize(item, size);
    });
    this.y -= 4;
  }
  divider(thickness = 0.75) {
    this.page.drawLine({ start: { x: this.margin, y: this.y }, end: { x: this.right, y: this.y }, thickness, color: BLACK });
  }
  heading(t: string) {
    this.y -= 12;
    this.ensure(48); // keep a heading with at least the first lines of its section
    const size = 11;
    this.y -= size;
    this.draw(t.toUpperCase(), this.margin, this.y, this.f.bold, size);
    this.y -= 5;
    this.divider();
    this.y -= 7;
  }

  /** Name and designation on the left; email, phone, address and links stacked on the right. */
  header(d: ResumeData) {
    const top = this.y;
    const contactSize = 9.5, contactGap = 5;
    const contact = [d.email, d.phone, d.location, ...splitLinks(d.links)].map((c) => (c ? this.clean(c).trim() : "")).filter(Boolean);
    const contactWidth = Math.min(this.width * 0.48, Math.max(0, ...contact.map((c) => this.f.regular.widthOfTextAtSize(c, contactSize))));
    const leftWidth = this.width - contactWidth - 24;

    let y = top;
    for (const line of this.wrap(d.fullName, this.f.bold, 26, leftWidth)) { y -= 26; this.draw(line, this.margin, y, this.f.bold, 26); y -= 4; }
    if (d.headline) {
      y -= 4;
      for (const line of this.wrap(d.headline, this.f.medium, 13, leftWidth)) { y -= 13; this.draw(line, this.margin, y, this.f.medium, 13); y -= 4; }
    }

    let ry = top - 2;
    for (const c of contact) {
      ry -= contactSize;
      const w = this.f.regular.widthOfTextAtSize(c, contactSize);
      this.draw(c, this.right - w, ry, this.f.regular, contactSize, hrefFor(c));
      ry -= contactGap;
    }

    this.y = Math.min(y, ry) - 10;
    this.divider(1.25);
    this.y -= 2;
  }
}

export async function generateResumePdf(d: ResumeData) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const files = await interFiles();
  const f: Fonts = {
    regular: await doc.embedFont(files.regular, { subset: true }),
    medium: await doc.embedFont(files.medium, { subset: true }),
    semibold: await doc.embedFont(files.semibold, { subset: true }),
    bold: await doc.embedFont(files.bold, { subset: true }),
  };
  const w = new ResumeWriter(doc, f);
  doc.setTitle(`${w.clean(d.fullName)} - Resume`);

  w.header(d);
  if (d.summary) { w.heading("Summary"); w.text(d.summary); }
  if (d.skills.length) { w.heading("Skills"); w.text(d.skills.join(", ")); }
  if (d.experience.length) {
    w.heading("Experience");
    d.experience.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.title} - ${e.company}`, e.period);
      if (e.location) w.text(e.location, { size: 9.5, font: f.medium });
      if (e.description) w.text(e.description);
    });
  }
  if (d.projects.length) {
    w.heading("Projects");
    d.projects.forEach((p, i) => {
      if (i > 0) w.y -= 6;
      w.row(p.title);
      if (p.description) w.text(p.description);
      if (p.skills.length) w.text(`Tech: ${p.skills.join(", ")}`, { size: 9.5, font: f.medium });
      w.links(splitLinks(p.links));
    });
  }
  if (d.education.length) {
    w.heading("Education");
    d.education.forEach((e, i) => {
      if (i > 0) w.y -= 6;
      w.row(`${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, [e.startYear, e.endYear].filter(Boolean).join(" - "));
      w.text([e.institution, e.grade ? `Grade: ${e.grade}` : null].filter(Boolean).join("  |  "), { size: 9.5 });
    });
  }
  if (d.certifications.length) { w.heading("Certifications"); for (const c of d.certifications) w.bullet(`${c.name}${c.issuer ? ` (${c.issuer}${c.year ? `, ${c.year}` : ""})` : ""}`); }
  if (d.achievements.length) { w.heading("Achievements"); for (const a of d.achievements) w.bullet(`${a.title}${a.description ? `: ${a.description}` : ""}`); }
  return Buffer.from(await doc.save());
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFArray, PDFDocument, PDFName, PDFString, appendBezierCurve, clip, closePath, endPath, moveTo, popGraphicsState, pushGraphicsState, rgb,
  type PDFFont, type PDFImage, type PDFPage,
} from "pdf-lib";
import {
  DEFAULT_TEMPLATE_ROWS, LAYOUT_COLORS, RESUME_KIND_IDS, RESUME_PAGE, contrast, layoutInfo, mixColor, textOn,
  type ResumeFontWeight, type ResumeKind, type ResumeLayout, type ResumeOp, type ResumePreviews, type ResumeTemplateId, type TemplateColors,
} from "./resume-templates";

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
  /** The profile photo, for the templates that show one: a JPEG or PNG, and where the preview loads it from. */
  photo?: { data: Uint8Array; url: string | null } | null;
};

/** A JPEG or PNG the PDF can hold; any other format (WebP) shows the initials instead. */
export function photoFormat(data: Uint8Array): "png" | "jpg" | null {
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return "png";
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpg";
  return null;
}

const BLACK = "#000000", WHITE = "#ffffff", NAVY = "#01216f", TEAL = "#0f766e", SLATE = "#1e293b";

type SectionName = "skills" | "experience" | "projects" | "education" | "certifications" | "achievements";

/** A column down one side of every page, with the photo, contacts and the sections it lists. */
type Sidebar = { side: "left" | "right"; width: number; bg: string; fg: string; muted: string; accent: string; sections: SectionName[] };
/**
 * `header`: how the name, designation and contacts sit at the top. `heading`: how section headings look.
 * `accent` colours the headings and lines; `name` the name; `tint` heading bars and light header bands;
 * `band` a dark header band; `stripe` a strip down the left edge of every page; `photo` the circle with the
 * initials when there is no photo.
 */
type Theme = {
  header: "split" | "band" | "centered" | "stacked" | "photo-left" | "photo-center" | "sidebar";
  heading: "rule" | "line" | "underline" | "bar" | "marker";
  accent: string; name?: string; tint?: string; band?: string; stripe?: string; photo?: { bg: string; fg: string }; sidebar?: Sidebar;
};
const THEMES: Record<ResumeTemplateId, Theme> = {
  classic: { header: "split", heading: "rule", accent: BLACK },
  executive: { header: "centered", heading: "line", accent: NAVY, name: NAVY },
  corporate: { header: "band", heading: "underline", accent: TEAL, band: SLATE },
  profile: {
    header: "sidebar", heading: "marker", accent: NAVY, name: NAVY, photo: { bg: "#2c4a8f", fg: WHITE },
    sidebar: { side: "left", width: 182, bg: NAVY, fg: WHITE, muted: "#8fa3d4", accent: WHITE, sections: ["skills", "education", "certifications"] },
  },
  spotlight: { header: "photo-left", heading: "bar", accent: TEAL, tint: "#e2f1ee", photo: { bg: "#e2f1ee", fg: TEAL } },
  academic: { header: "centered", heading: "bar", accent: BLACK, tint: "#eceff3" },
  fresh: { header: "stacked", heading: "marker", accent: TEAL, name: TEAL, stripe: TEAL },
  campus: {
    header: "sidebar", heading: "line", accent: NAVY, name: NAVY, photo: { bg: "#d5e0f5", fg: NAVY },
    sidebar: { side: "right", width: 178, bg: "#eaf0fb", fg: SLATE, muted: "#9fb2d6", accent: NAVY, sections: ["skills", "certifications", "achievements"] },
  },
  portrait: { header: "photo-center", heading: "underline", accent: TEAL, tint: "#e8f4f1", photo: { bg: "#cfe8e2", fg: TEAL } },
};

/** A layout's theme in a template's own colours. Text on a band or side column turns white or dark, whichever can be read on it. */
function themeIn(template: ResumeTemplateId, { color, bandColor }: TemplateColors): Theme {
  const own = LAYOUT_COLORS[template];
  const t: Theme = { ...THEMES[template] };
  if (color && color !== own.color) {
    t.accent = color;
    if (t.name) t.name = color;
    if (t.stripe) t.stripe = color;
    if (t.tint) t.tint = mixColor(color, WHITE, 0.88);
    if (t.photo && !t.sidebar) t.photo = { bg: mixColor(color, WHITE, 0.8), fg: color };
  }
  if (own.band && ((bandColor && bandColor !== own.band) || t.accent !== own.color)) {
    const bg = bandColor ?? own.band, fg = textOn(bg);
    if (t.band) t.band = bg;
    if (t.sidebar) {
      const accent = fg === WHITE ? WHITE : contrast(t.accent, bg) >= 4.5 ? t.accent : fg;
      t.sidebar = { ...t.sidebar, bg, fg, muted: mixColor(bg, fg, 0.4), accent };
      const circle = mixColor(bg, fg, 0.18);
      t.photo = { bg: circle, fg: contrast(accent, circle) >= 4.5 ? accent : textOn(circle) };
    }
  }
  return t;
}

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
const SIZE = 10, SMALL = 9.5, GAP = 4, MARGIN = 48;
/** Narrower than this (a side column), dates go under a title instead of beside it. */
const NARROW = 260;

class ResumeWriter {
  readonly pages: ResumeLayout = [[]];
  /** The page being written, and the column on it. A second column goes back to the first page. */
  page = 0;
  y = RESUME_PAGE.height - MARGIN;
  left = MARGIN;
  right = RESUME_PAGE.width - MARGIN;
  top = RESUME_PAGE.height - MARGIN;
  /** Text colour, and the side column's colours while writing it. */
  fg = BLACK;
  side: Sidebar | null = null;
  private readonly glyphs: Set<number>;
  /** Word widths at size 1. Measuring is slow, and wrapping needs the width of every word. */
  private readonly words = new Map<string, number>();
  private sections = 0;

  constructor(readonly f: Fonts, readonly t: Theme, readonly photoSrc: string | null | undefined) {
    this.glyphs = new Set(f.regular.getCharacterSet());
  }
  get width() { return this.right - this.left; }
  newPage() {
    this.page++;
    if (!this.pages[this.page]) this.pages.push([]);
    this.y = this.top;
  }
  ensure(h: number) { if (this.y - h < MARGIN) this.newPage(); }
  /** Writes from now on in another column, from the top of the first page. */
  column(left: number, right: number, side: Sidebar | null = null) {
    Object.assign(this, { left, right, side, page: 0, y: this.top, sections: 0, fg: side?.fg ?? BLACK });
  }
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
  add(op: ResumeOp) { this.pages[this.page]!.push(op); }
  draw(text: string, x: number, y: number, { font = "regular", size = SIZE, color = this.fg, href }: TextOptions = {}) {
    if (text) this.add({ kind: "text", text, x, y, width: this.measure(text, font, size), size, font, color, ...(href ? { href } : {}) });
  }
  rect(x: number, y: number, width: number, height: number, color: string) { this.add({ kind: "rect", x, y, width, height, color }); }
  divider(height = 0.75, color = this.t.accent) { this.rect(this.left, this.y - height / 2, this.width, height, color); }

  text(t: string, { font = "regular", size = SIZE, gap = GAP, color }: TextOptions & { gap?: number } = {}) {
    for (const line of this.wrap(t, font, size, this.width)) {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.left, this.y, { font, size, color });
      this.y -= gap;
    }
  }
  /** Each line centred in the column. */
  centered(t: string, { font = "regular", size = SIZE, gap = GAP, color }: TextOptions & { gap?: number } = {}) {
    for (const line of this.wrap(t, font, size, this.width)) {
      this.ensure(size + gap);
      this.y -= size;
      this.draw(line, this.left + (this.width - this.measure(line, font, size)) / 2, this.y, { font, size, color });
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
  /** Bold title on the left, dates on the right of the same line (under it, in a side column). */
  row(left: string, right?: string | null) {
    const size = 10.5;
    const r = right ? this.clean(right) : "";
    if (this.width < NARROW) {
      this.ensure(size + GAP + 14);
      this.text(left, { font: "semibold", size });
      if (r) this.text(r, { font: "medium", size: SMALL });
      return;
    }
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
  /** Contacts or links side by side, separated by bars, each one clickable; they wrap between items. `center` centres each line. */
  inline(items: Contact[], { gap = GAP, color, center = false }: { gap?: number; color?: string; center?: boolean } = {}) {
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
      const lineWidth = line.reduce((n, c, i) => n + wide(c.text) + (i > 0 ? wide(bar) : 0), 0);
      let x = center ? this.left + (this.width - lineWidth) / 2 : this.left;
      line.forEach((c, i) => {
        if (i > 0) { this.draw(bar, x, this.y, { size: SMALL, color }); x += wide(bar); }
        this.draw(c.text, x, this.y, { size: SMALL, color, href: c.href });
        x += wide(c.text);
      });
      this.y -= gap;
    }
  }
  /** One contact or link a line (a side column). */
  stacked(items: Contact[]) {
    for (const c of items) for (const line of this.wrap(c.text, "regular", SMALL, this.width)) {
      this.ensure(SMALL + 5);
      this.y -= SMALL;
      this.draw(line, this.left, this.y, { size: SMALL, href: c.href });
      this.y -= 5;
    }
  }

  /** A section's heading, styled by the theme; in a side column, a small heading with a thin line under it. */
  heading(t: string) {
    const first = this.sections++ === 0;
    const label = t.toUpperCase(), size = 11;
    if (!this.side && this.t.heading === "rule") {
      if (!first) {
        // Keep a heading with at least the first lines of its section. A new page needs no line at its top.
        if (this.y - 72 < MARGIN) { this.newPage(); this.y += 12; }
        else { this.y -= 10; this.divider(); this.y -= 2; }
      }
      this.y -= 23;
      this.draw(label, this.left, this.y, { font: "bold", size, color: this.t.accent });
      this.y -= 8;
      return;
    }
    if (!first) this.y -= this.side || this.t.heading === "underline" ? 12 : 16;
    if (this.y - 60 < MARGIN) this.newPage();
    if (this.side) {
      this.y -= 10;
      this.draw(label, this.left, this.y, { font: "bold", size: 10, color: this.side.accent });
      this.y -= 5;
      this.divider(0.6, this.side.muted);
      this.y -= 8;
      return;
    }
    const accent = this.t.accent, labelWidth = this.measure(label, "bold", size);
    switch (this.t.heading) {
      case "bar": {
        const h = 19;
        this.rect(this.left, this.y - h, this.width, h, this.t.tint ?? "#eeeeee");
        this.draw(label, this.left + 8, this.y - 13.5, { font: "bold", size, color: accent });
        this.y -= h + 8;
        return;
      }
      case "line":
        this.y -= size + 2;
        this.draw(label, this.left, this.y, { font: "bold", size, color: accent });
        if (labelWidth + 10 < this.width) this.rect(this.left + labelWidth + 10, this.y + 3.5, this.width - labelWidth - 10, 0.75, accent);
        this.y -= 9;
        return;
      case "underline":
        this.y -= size + 2;
        this.draw(label, this.left, this.y, { font: "bold", size, color: accent });
        this.y -= 5;
        this.divider(1);
        this.y -= 6;
        return;
      default: // marker
        this.y -= size + 2;
        this.rect(this.left, this.y + 0.5, 7, 7, accent);
        this.draw(label, this.left + 13, this.y, { font: "bold", size, color: accent });
        this.y -= 9;
    }
  }

  /** Email, phone, address and links, without the https:// that only takes up room. */
  contacts(d: ResumeData): Contact[] {
    return [d.email, d.phone, d.location, ...splitLinks(d.links)].map((c) => (c ? this.clean(c).trim() : "")).filter(Boolean)
      .map((c) => ({ text: c.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), href: hrefFor(c) }));
  }

  /** The photo in a circle with its bottom left at x, y; without one, the initials. */
  photo(d: ResumeData, x: number, y: number, size: number) {
    if (d.photo) { this.add({ kind: "photo", x, y, size, src: this.photoSrc ?? null }); return; }
    const colors = this.t.photo ?? { bg: "#e2e8f0", fg: this.t.accent };
    const r = size / 2, letters = initials(this.clean(d.fullName)), fontSize = size * 0.34;
    this.add({ kind: "circle", cx: x + r, cy: y + r, r, color: colors.bg });
    this.draw(letters, x + r - this.measure(letters, "bold", fontSize) / 2, y + r - fontSize * 0.36, { font: "bold", size: fontSize, color: colors.fg });
  }

  header(d: ResumeData) {
    const name = this.t.name ?? BLACK;
    switch (this.t.header) {
      case "split": return this.splitHeader(d);
      case "band": return this.bandHeader(d);
      case "centered":
        this.centered(d.fullName, { font: "bold", size: 24, gap: 6, color: name });
        if (d.headline) this.centered(d.headline, { font: "medium", size: 12, gap: 8, color: this.t.accent === BLACK ? undefined : this.t.accent });
        this.y -= 2;
        this.inline(this.contacts(d), { center: true, gap: 5 });
        this.y -= 8;
        this.divider(1);
        this.y -= 4;
        return;
      case "stacked":
        this.text(d.fullName, { font: "bold", size: 26, gap: 6, color: name });
        if (d.headline) this.text(d.headline, { font: "medium", size: 13, gap: 8 });
        this.y -= 2;
        this.inline(this.contacts(d), { gap: 5 });
        this.y -= 6;
        return;
      case "photo-left": {
        const size = 78, top = this.y, keep = this.left;
        this.photo(d, this.left, top - size, size);
        this.left += size + 18;
        this.y -= 6;
        this.text(d.fullName, { font: "bold", size: 24, gap: 6, color: name });
        if (d.headline) this.text(d.headline, { font: "medium", size: 12, gap: 7, color: this.t.accent });
        this.y -= 2;
        this.inline(this.contacts(d), { gap: 5 });
        this.left = keep;
        this.y = Math.min(this.y, top - size) - 14;
        return;
      }
      case "photo-center": {
        const size = 72;
        this.y = RESUME_PAGE.height - 28;
        this.photo(d, (RESUME_PAGE.width - size) / 2, this.y - size, size);
        this.y -= size + 2;
        this.centered(d.fullName, { font: "bold", size: 22, gap: 5, color: name });
        if (d.headline) this.centered(d.headline, { font: "medium", size: 12, gap: 7, color: this.t.accent });
        this.y -= 2;
        this.inline(this.contacts(d), { center: true, gap: 5 });
        // The band's height depends on how the text wraps, so it is added last, underneath the text.
        const bottom = this.y - 10;
        this.pages[0]!.unshift({ kind: "rect", x: 0, y: bottom, width: RESUME_PAGE.width, height: RESUME_PAGE.height - bottom, color: this.t.tint ?? "#f1f5f9" });
        this.y = bottom - 4;
        return;
      }
      default: // sidebar: the contacts are in the side column
        this.text(d.fullName, { font: "bold", size: 26, gap: 6, color: name });
        if (d.headline) this.text(d.headline, { font: "medium", size: 13, gap: 6, color: this.t.accent });
        this.y -= 8;
    }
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
  /** A band across the page with the name, designation and contacts in white (dark, on a light band). */
  private bandHeader(d: ResumeData) {
    const color = textOn(this.t.band ?? this.t.accent);
    this.y = RESUME_PAGE.height - 36;
    this.text(d.fullName, { font: "bold", size: 26, gap: 6, color });
    if (d.headline) this.text(d.headline, { font: "medium", size: 13, gap: 8, color });
    this.y -= 4;
    this.inline(this.contacts(d), { color, gap: 5 });
    // The band's height depends on how the text wraps, so it is added last, underneath the text.
    const bottom = this.y - 14;
    this.pages[0]!.unshift({ kind: "rect", x: 0, y: bottom, width: RESUME_PAGE.width, height: RESUME_PAGE.height - bottom, color: this.t.band ?? this.t.accent });
    this.y = bottom - 6;
  }
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

const SECTION_ORDER: Record<ResumeKind, SectionName[]> = {
  cv: ["education", "skills", "projects", "experience", "certifications", "achievements"],
  resume: ["skills", "experience", "projects", "education", "certifications", "achievements"],
};

/** Each writes its section, or nothing when it is empty. */
const SECTIONS: Record<SectionName, (w: ResumeWriter, d: ResumeData) => void> = {
  skills(w, d) {
    if (!d.skills.length) return;
    w.heading("Skills");
    // One a line in a side column; a list across the page.
    if (w.width < NARROW) for (const s of d.skills) w.bullet(s);
    else w.text(d.skills.join(", "));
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

/**
 * Where every piece of text goes, page by page, for a template. With a side column, the main column comes
 * first (the name, then the sections), then the side column from the top of the first page.
 */
export async function layoutResume(d: ResumeData, template: ResumeTemplateId = "classic", kind: ResumeKind = "resume", colors: TemplateColors = {}): Promise<ResumeLayout> {
  const t = themeIn(template, colors), sb = t.sidebar;
  const w = new ResumeWriter(await measuringFonts(), t, d.photo?.url);
  const W = RESUME_PAGE.width, H = RESUME_PAGE.height;
  if (sb) {
    w.top = H - 44;
    w.column(sb.side === "left" ? sb.width + 26 : 40, sb.side === "left" ? W - 40 : W - sb.width - 26);
  } else if (t.stripe) w.left += 6;
  w.header(d);
  if (d.summary) { w.heading("Summary"); w.text(d.summary); }
  for (const name of SECTION_ORDER[kind]) if (!sb?.sections.includes(name)) SECTIONS[name](w, d);

  if (sb) {
    const x = sb.side === "left" ? 0 : W - sb.width, pad = 20, size = 104;
    w.column(x + pad, x + sb.width - pad, sb);
    w.photo(d, x + (sb.width - size) / 2, w.y - size, size);
    w.y -= size + 6;
    w.heading("Contact");
    w.stacked(w.contacts(d));
    for (const name of SECTION_ORDER[kind]) if (sb.sections.includes(name)) SECTIONS[name](w, d);
    for (const page of w.pages) page.unshift({ kind: "rect", x, y: 0, width: sb.width, height: H, color: sb.bg });
  }
  if (t.stripe) for (const page of w.pages) page.unshift({ kind: "rect", x: 0, y: 0, width: 10, height: H, color: t.stripe });
  return w.pages;
}

/** The same details laid out in each kind's templates. */
export async function layoutAllTemplates(d: ResumeData, templates: readonly ({ id: string; layout: ResumeTemplateId } & TemplateColors)[] = DEFAULT_TEMPLATE_ROWS): Promise<ResumePreviews> {
  const of = (kind: ResumeKind) => templates.filter((t) => layoutInfo(t.layout).kinds.includes(kind));
  const byTemplate = async (kind: ResumeKind) => Object.fromEntries(await Promise.all(of(kind).map(async (t) => [t.id, await layoutResume(d, t.layout, kind, t)] as const)));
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

/** The photo, filling a circle and cropped to it. */
function drawPhoto(page: PDFPage, image: PDFImage, { x, y, size }: Extract<ResumeOp, { kind: "photo" }>) {
  const r = size / 2, cx = x + r, cy = y + r, k = 0.5523 * r;
  const scale = Math.max(size / image.width, size / image.height), w = image.width * scale, h = image.height * scale;
  page.pushOperators(
    pushGraphicsState(), moveTo(cx + r, cy),
    appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r), appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
    appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r), appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
    closePath(), clip(), endPath(),
  );
  page.drawImage(image, { x: x + (size - w) / 2, y: y + (size - h) / 2, width: w, height: h });
  page.pushOperators(popGraphicsState());
}

export async function generateResumePdf(d: ResumeData, template: ResumeTemplateId = "classic", kind: ResumeKind = "resume", colors: TemplateColors = {}) {
  const layout = await layoutResume(d, template, kind, colors);
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  doc.setTitle(`${d.fullName} - ${kind === "cv" ? "CV" : "Resume"}`);
  const usesPhoto = d.photo && layout.some((ops) => ops.some((op) => op.kind === "photo"));
  const format = usesPhoto ? photoFormat(d.photo!.data) : null;
  const image = format === "png" ? await doc.embedPng(d.photo!.data) : format === "jpg" ? await doc.embedJpg(d.photo!.data) : null;
  for (const ops of layout) {
    const page = doc.addPage([RESUME_PAGE.width, RESUME_PAGE.height]);
    for (const op of ops) {
      if (op.kind === "rect") { page.drawRectangle({ x: op.x, y: op.y, width: op.width, height: op.height, color: pdfColor(op.color) }); continue; }
      if (op.kind === "circle") { page.drawCircle({ x: op.cx, y: op.cy, size: op.r, color: pdfColor(op.color) }); continue; }
      if (op.kind === "photo") { if (image) drawPhoto(page, image, op); continue; }
      page.drawText(op.text, { x: op.x, y: op.y, size: op.size, font: fonts[op.font], color: pdfColor(op.color) });
      if (op.href) addLink(doc, page, op, op.href);
    }
  }
  return Buffer.from(await doc.save());
}

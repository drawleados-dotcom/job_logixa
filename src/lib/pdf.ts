import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

// Standard PDF fonts only support WinAnsi; strip anything else so generation never throws.
const clean = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/•/g, "-").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    }
    lines.push(line);
  }
  return lines;
}

class Writer {
  page!: PDFPage;
  y = 0;
  constructor(private doc: PDFDocument, private font: PDFFont, private bold: PDFFont, private margin = 50) { this.newPage(); }
  get width() { return this.page.getWidth() - this.margin * 2; }
  newPage() { this.page = this.doc.addPage([595, 842]); this.y = 842 - this.margin; }
  ensure(h: number) { if (this.y - h < this.margin) this.newPage(); }
  text(t: string, { size = 10, bold = false, color = rgb(0.15, 0.17, 0.22), gap = 4 } = {}) {
    const f = bold ? this.bold : this.font;
    for (const line of wrap(t, f, size, this.width)) {
      this.ensure(size + gap);
      this.page.drawText(line, { x: this.margin, y: this.y - size, size, font: f, color });
      this.y -= size + gap;
    }
  }
  heading(t: string) {
    this.y -= 8;
    this.ensure(30);
    this.text(t.toUpperCase(), { size: 11, bold: true, color: rgb(0.11, 0.3, 0.85) });
    this.page.drawLine({ start: { x: this.margin, y: this.y + 1 }, end: { x: this.margin + this.width, y: this.y + 1 }, thickness: 0.6, color: rgb(0.8, 0.84, 0.9) });
    this.y -= 6;
  }
}

// The Resume Builder PDF has its own layout and font (Inter).
export { generateResumePdf, layoutAllTemplates, layoutResume, photoFormat, type ResumeData } from "./resume-pdf";

export async function generateCertificatePdf(opts: { title: string; recipient: string; body: string; issuer: string; date: string; certificateId: string }) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const blue = rgb(2 / 255, 52 / 255, 149 / 255); // Logixa blue
  page.drawRectangle({ x: 20, y: 20, width: 802, height: 555, borderColor: blue, borderWidth: 3 });
  page.drawRectangle({ x: 32, y: 32, width: 778, height: 531, borderColor: rgb(0.75, 0.8, 0.92), borderWidth: 1 });
  const center = (t: string, y: number, size: number, f: PDFFont, color = rgb(0.1, 0.12, 0.18)) => {
    const s = clean(t);
    page.drawText(s, { x: (842 - f.widthOfTextAtSize(s, size)) / 2, y, size, font: f, color });
  };
  center("LOGIXA", 510, 14, bold, blue);
  center(opts.title.toUpperCase(), 450, 28, bold);
  center("This is to certify that", 400, 13, font, rgb(0.4, 0.42, 0.48));
  center(opts.recipient, 350, 34, italic);
  wrap(opts.body, font, 13, 620).forEach((line, i) => center(line, 300 - i * 20, 13, font));
  page.drawText(clean(opts.issuer), { x: 90, y: 110, size: 12, font: bold });
  page.drawText("Issued by", { x: 90, y: 92, size: 10, font, color: rgb(0.4, 0.42, 0.48) });
  page.drawText(clean(opts.date), { x: 620, y: 110, size: 12, font: bold });
  page.drawText("Date", { x: 620, y: 92, size: 10, font, color: rgb(0.4, 0.42, 0.48) });
  center(`Certificate ID: ${opts.certificateId}`, 50, 9, font, rgb(0.5, 0.52, 0.58));
  return Buffer.from(await doc.save());
}

/** Offer letter rendered from an approved company template. */
export async function generateOfferLetterPdf(o: { companyName: string; title: string; body: string; date: string; reference: string }) {
  const doc = await PDFDocument.create();
  doc.setTitle(clean(`${o.companyName} - ${o.title}`));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold);
  w.text(o.companyName, { size: 18, bold: true, color: rgb(2 / 255, 52 / 255, 149 / 255), gap: 6 });
  w.text(`Date: ${o.date}    Ref: ${o.reference}`, { size: 9, color: rgb(0.4, 0.42, 0.48), gap: 14 });
  w.text(o.title, { size: 14, bold: true, gap: 10 });
  for (const para of o.body.split(/\n{2,}/)) { w.text(para.trim(), { size: 11, gap: 5 }); w.y -= 8; }
  w.y -= 10;
  w.text("Issued via Logixa", { size: 8, color: rgb(0.55, 0.57, 0.62) });
  return Buffer.from(await doc.save());
}

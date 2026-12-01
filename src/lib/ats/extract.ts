import "server-only";
import JSZip from "jszip";
import { AppError } from "../errors";
import type { ExtractedResume } from "./types";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Reads the text of a resume the way an ATS parser would, plus layout signals that trip parsers up. */
export async function extractResume(data: Buffer, mimeType: string): Promise<ExtractedResume> {
  if (mimeType === "application/pdf") return extractPdf(data);
  if (mimeType === DOCX) return extractDocx(data);
  throw new AppError("Only PDF and DOCX resumes can be checked");
}

// ───────── PDF ─────────

async function extractPdf(data: Buffer): Promise<ExtractedResume> {
  const { getDocumentProxy, extractText, inspectPages, extractTextItems, extractLinks } = await import("unpdf");
  let doc;
  try {
    doc = await getDocumentProxy(new Uint8Array(data));
  } catch (e) {
    if ((e as { name?: string })?.name === "PasswordException") throw new AppError("This PDF is password-protected, so an ATS can't open it. Upload a copy without a password.");
    throw new AppError("This PDF couldn't be read. It may be damaged; export it again from your editor and re-upload.");
  }
  try {
    const [{ text, totalPages }, inspection, items, links] = await Promise.all([
      extractText(doc, { mergePages: false }),
      inspectPages(doc),
      extractTextItems(doc),
      extractLinks(doc).catch(() => ({ links: [] as string[][] })),
    ]);
    const scannedPages = inspection.pages.filter((p) => p.textLength - p.invisibleTextLength < 30 && p.imageCoverage > 0.4).length;
    return {
      kind: "pdf",
      text: text.join("\n\n"),
      pages: totalPages,
      sizeBytes: data.length,
      layout: {
        scannedPages,
        images: inspection.pages.reduce((n, p) => n + p.imageCount, 0),
        multiColumn: items.items.some(looksMultiColumn),
        tables: 0,
        textBoxes: 0,
        headerFooterText: "",
        links: [...new Set(links.links.flat())],
      },
    };
  } finally {
    // Frees pdf.js memory. pdf.js 5 (unpdf 2) destroys a document through its loading task; the
    // document itself has no destroy(), and calling it threw and broke every PDF check. Cleanup
    // is best-effort: it must never fail a check that has already read the resume.
    try {
      await doc.loadingTask?.destroy();
    } catch { /* already gone */ }
  }
}

type TextItem = { str: string; x: number; y: number; width: number };
const DATE_LIKE = /\b(19|20)\d{2}\b|\bpresent\b|\bcurrent\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

/**
 * True when a page reads like two columns: many lines either start mid-page or carry a second
 * block of prose far to the right. Right-aligned dates and locations don't count.
 */
export function looksMultiColumn(items: TextItem[]) {
  const visible = items.filter((i) => i.str.trim());
  if (visible.length < 10) return false;
  const left = Math.min(...visible.map((i) => i.x));
  const right = Math.max(...visible.map((i) => i.x + i.width));
  const width = right - left;
  if (width <= 0) return false;
  const lines = new Map<number, TextItem[]>();
  for (const i of visible) {
    const key = Math.round(i.y / 2);
    lines.set(key, [...(lines.get(key) ?? []), i]);
  }
  let total = 0, split = 0;
  for (const line of lines.values()) {
    line.sort((a, b) => a.x - b.x);
    const text = line.map((i) => i.str).join(" ").trim();
    if (text.length < 3) continue;
    total++;
    // Join items into segments separated by wide gaps.
    const segments: { x: number; text: string }[] = [];
    let end = -Infinity;
    for (const i of line) {
      if (i.x - end > width * 0.08 || !segments.length) segments.push({ x: i.x, text: i.str });
      else segments[segments.length - 1]!.text += i.str;
      end = Math.max(end, i.x + i.width);
    }
    const isProse = (t: string) => t.trim().length >= 12 && !(t.trim().length <= 30 && DATE_LIKE.test(t));
    const startsMidPage = segments[0]!.x > left + width * 0.3 && isProse(segments[0]!.text);
    const secondBlock = segments.slice(1).some((s) => s.x > left + width * 0.3 && isProse(s.text));
    if (startsMidPage || secondBlock) split++;
  }
  return total >= 10 && split / total >= 0.3;
}

// ───────── DOCX ─────────

async function extractDocx(data: Buffer): Promise<ExtractedResume> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new AppError("This DOCX file couldn't be opened. Save it again from Word and re-upload.");
  }
  const read = async (path: string) => (await zip.file(path)?.async("string")) ?? "";
  const body = await read("word/document.xml");
  if (!body) throw new AppError("This DOCX file has no document body. Save it again from Word and re-upload.");
  // Text boxes are stored twice (a modern and a fallback copy); keep only one.
  const xml = body.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, "");

  const parts = Object.keys(zip.files).filter((p) => /^word\/(header|footer)\d*\.xml$/.test(p));
  const headerFooterText = (await Promise.all(parts.map(async (p) => docxText(await read(p))))).join("\n").trim();
  const rels = (await Promise.all(Object.keys(zip.files).filter((p) => /^word\/_rels\/.*\.rels$/.test(p)).map(read))).join("\n");
  const links = [...rels.matchAll(/<Relationship\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((r) => /TargetMode="External"/.test(r) && /\/hyperlink"/.test(r))
    .map((r) => decodeXml(r.match(/Target="([^"]*)"/)?.[1] ?? ""))
    .filter(Boolean);
  const pages = Number((await read("docProps/app.xml")).match(/<Pages>(\d+)<\/Pages>/)?.[1]) || null;

  return {
    kind: "docx",
    text: docxText(xml),
    pages,
    sizeBytes: data.length,
    layout: {
      scannedPages: 0,
      images: (xml.match(/<pic:pic\b/g)?.length ?? 0) + (xml.match(/<v:imagedata\b/g)?.length ?? 0),
      multiColumn: [...xml.matchAll(/<w:cols\b[^>]*\bw:num="(\d+)"/g)].some((m) => Number(m[1]) > 1),
      tables: xml.match(/<w:tbl>/g)?.length ?? 0,
      textBoxes: xml.match(/<w:txbxContent\b/g)?.length ?? 0,
      headerFooterText,
      links: [...new Set(links)],
    },
  };
}

/** Text of a WordprocessingML part: paragraphs on their own lines, list items as "• " bullets. */
export function docxText(xml: string) {
  let out = "";
  let listItem = false, started = false;
  const token = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\b[^>]*\/>|<w:cr\/>|<\/w:p>|<w:numPr>|<w:p\b(?:\s[^>]*)?>/g;
  for (const m of xml.matchAll(token)) {
    const t = m[0];
    if (m[1] !== undefined) {
      if (!started) { if (listItem) out += "• "; started = true; }
      out += decodeXml(m[1]);
    } else if (t === "</w:p>") { out += "\n"; listItem = false; started = false; }
    else if (t.startsWith("<w:p")) { listItem = false; started = false; }
    else if (t === "<w:numPr>") listItem = true;
    else if (t === "<w:tab/>") out += "\t";
    else out += "\n";
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

function decodeXml(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

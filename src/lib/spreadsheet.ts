import { AppError } from "./errors";

/** Rows of a spreadsheet, keyed by the header row. */
export type SheetRow = Record<string, string>;

const MAX_BYTES = 5 * 1024 * 1024;

export async function parseCsv(text: string): Promise<SheetRow[]> {
  const Papa = (await import("papaparse")).default;
  const res = Papa.parse<SheetRow>(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
  return res.data.filter((r) => Object.values(r).some((v) => typeof v === "string" && v.trim()));
}

/** A .csv or .xlsx upload (first worksheet) → rows keyed by the header row. */
export async function parseSpreadsheetFile(buffer: Buffer, filename: string): Promise<SheetRow[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) return parseCsv(buffer.toString("utf8"));
  if (lower.endsWith(".xlsx")) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const headers: string[] = [];
    ws.getRow(1).eachCell((c, i) => (headers[i] = String(c.text ?? "").trim()));
    const rows: SheetRow[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const r: SheetRow = {};
      row.eachCell((c, i) => { if (headers[i]) r[headers[i]!] = String(c.text ?? "").trim(); });
      if (Object.values(r).some(Boolean)) rows.push(r);
    });
    return rows;
  }
  throw new AppError("Upload a .csv or .xlsx file");
}

/**
 * The CSV export address of a Google Sheets link: an edit/view link (docs.google.com/spreadsheets/d/<id>/…)
 * or a "Publish to web" link (…/d/e/<id>/pub…). The tab in the link (gid) is read, else the first tab.
 * Only docs.google.com links are accepted, and the address is built here, so nothing else is ever fetched.
 */
export function googleSheetCsvUrl(link: string) {
  let u: URL;
  try { u = new URL(link.trim()); } catch { throw new AppError("Paste the full Google Sheets link (https://docs.google.com/spreadsheets/…)"); }
  if (u.protocol !== "https:" || u.hostname !== "docs.google.com") throw new AppError("Only Google Sheets links (https://docs.google.com/spreadsheets/…) can be imported");
  const gid = u.searchParams.get("gid") ?? u.hash.match(/gid=(\d+)/)?.[1];
  const tab = gid && /^\d+$/.test(gid) ? `&gid=${gid}` : "";
  const published = u.pathname.match(/^\/spreadsheets\/d\/e\/([\w-]+)/);
  if (published) return `https://docs.google.com/spreadsheets/d/e/${published[1]}/pub?output=csv${tab}`;
  const sheet = u.pathname.match(/^\/spreadsheets\/d\/([\w-]+)/);
  if (!sheet) throw new AppError("This is not a Google Sheets link");
  return `https://docs.google.com/spreadsheets/d/${sheet[1]}/export?format=csv${tab}`;
}

const NOT_SHARED = "Talentsphere could not open this sheet. In Google Sheets choose Share → General access → Anyone with the link (Viewer), then try again.";

/** Reads a Google Sheet that is shared with "Anyone with the link" (or published to the web). */
export async function fetchGoogleSheetRows(link: string): Promise<SheetRow[]> {
  const url = googleSheetCsvUrl(link);
  let res: Response;
  try {
    res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch {
    throw new AppError("Google Sheets did not answer. Try again, or download the sheet as CSV and upload it.");
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) throw new AppError(NOT_SHARED);
  if (!res.ok) throw new AppError(`Google Sheets answered with an error (${res.status}). Try again, or upload the sheet as CSV.`);
  // A private sheet sends Google's sign-in page instead of CSV.
  if ((res.headers.get("content-type") ?? "").includes("text/html")) throw new AppError(NOT_SHARED);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new AppError("The sheet is too large (max 5 MB)");
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new AppError("The sheet is too large (max 5 MB)");
  return parseCsv(text);
}

/** Lower-case a header and collapse punctuation, so "HR Contact E-mail" and "hr_contact_email" match. */
export const headerKey = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

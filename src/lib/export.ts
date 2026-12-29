import "server-only";
import { NextResponse } from "next/server";
import { dayKey } from "./calendar-days";
import { formatZoned } from "./dates";
import { toCsv } from "./utils";

type Row = Record<string, unknown>;

/** Excel cells have no time zone: the file library writes the UTC time, so hand it the India time as if it were UTC. */
export const excelDate = (d: Date) => new Date(formatZoned(d, "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"));

/** Sends report rows as CSV (default) or Excel (`format=xlsx`). */
export async function exportResponse(rows: Row[], baseName: string, format?: string | null) {
  const stamp = dayKey(new Date());
  if (format === "xlsx") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = "Logixa";
    const ws = wb.addWorksheet(baseName.slice(0, 31));
    const cols = rows.length ? Object.keys(rows[0]!) : ["no data"];
    ws.columns = cols.map((key) => ({ header: key, key, width: Math.min(40, Math.max(12, key.length + 4)) }));
    ws.getRow(1).font = { bold: true };
    for (const r of rows) ws.addRow(Object.fromEntries(cols.map((c) => [c, r[c] instanceof Date ? excelDate(r[c]) : r[c] ?? ""])));
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    return new NextResponse(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${baseName}-${stamp}.xlsx"` } });
  }
  return new NextResponse(toCsv(rows) || "no data\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${baseName}-${stamp}.csv"` } });
}

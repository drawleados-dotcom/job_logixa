import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow } from "date-fns";
import { DEFAULT_TIME_ZONE } from "./calendar-days";
import { formatZoned } from "./dates";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Dates and times as people read them, in India time whatever zone the server or the browser is in (lib/dates.ts). */
export function formatDate(d?: Date | string | null, fmt = "dd MMM yyyy", timeZone = DEFAULT_TIME_ZONE) {
  if (!d) return "—";
  return formatZoned(d, fmt, timeZone);
}
export const formatDateTime = (d?: Date | string | null) => formatDate(d, "dd MMM yyyy, h:mm a");
export const timeAgo = (d: Date | string) => formatDistanceToNow(new Date(d), { addSuffix: true });

export function formatMoney(v?: number | null, currency = "INR") {
  if (v == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
}

export function formatSalaryRange(min?: number | null, max?: number | null, currency = "INR") {
  if (!min && !max) return "Salary not disclosed"; // left blank or 0
  if (min != null && max != null) return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
  return formatMoney(min ?? max, currency);
}

export function pct(part: number, whole: number, digits = 1) {
  if (!whole) return 0;
  return Number(((part / whole) * 100).toFixed(digits));
}

/** A 10th / 12th score, entered as a percentage or a CGPA: 10 or less is a CGPA (no one passes with 10%). */
export function schoolScore(v?: number | null) {
  if (v == null) return null;
  return v <= 10 ? `${v} CGPA` : `${v}%`;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]!);
  const esc = (v: unknown) => {
    const s = v == null ? "" : v instanceof Date ? formatZoned(v, "yyyy-MM-dd'T'HH:mm:ssxxx") : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
}

export function splitList(v?: string | null) {
  return (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** 240 KB, 1.4 MB */
export const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** "1 job", "3 jobs", "3 companies" (pass the plural when it isn't just an s). */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

export function humanize(v: string) {
  return v.toLowerCase().split("_").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

export function num(v: unknown) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Formats a time in the interview's own time zone, e.g. "12 Dec 2026, 3:00 pm IST". */
export function formatInTz(d: Date, timeZone = DEFAULT_TIME_ZONE) {
  return new Intl.DateTimeFormat("en-IN", { timeZone, day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(d);
}

/** The name a resume downloads as. An uploaded one is often named after its file, so its ending is not added twice. */
export const resumeFileName = (r: { name: string; mimeType: string }) => `${r.name.replace(/\.(pdf|docx)$/i, "").replace(/[^\w.-]+/g, "_")}${r.mimeType === "application/pdf" ? ".pdf" : ".docx"}`;

/** The numbers after the one a reference ends with: "DD-2026-018" → ["019", "020"]. */
export function followingNumbers(id: string, count = 2) {
  const last = /\d+$/.exec(id)?.[0] ?? "0";
  return Array.from({ length: count }, (_, i) => String(Number(last) + i + 1).padStart(last.length, "0"));
}

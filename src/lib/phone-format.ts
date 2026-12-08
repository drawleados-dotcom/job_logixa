import { AppError } from "./errors";

/** Normalises an Indian or international mobile number to +<country><number>. Safe to use in the browser. */
export function normalizePhone(raw: string) {
  let p = raw.trim().replace(/[\s\-().]/g, "");
  if (/^0\d{10}$/.test(p)) p = p.slice(1);
  if (/^[6-9]\d{9}$/.test(p)) p = `+91${p}`; // 10-digit Indian mobile
  if (/^91[6-9]\d{9}$/.test(p)) p = `+${p}`;
  if (!/^\+[1-9]\d{7,14}$/.test(p)) throw new AppError("Enter a valid mobile number (e.g. 98765 43210 or +44 7700 900123)");
  return p;
}

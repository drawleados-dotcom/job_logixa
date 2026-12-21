import { AppError } from "./errors";

/** Shown for every rejected number, whatever is wrong with it. */
const INVALID_MESSAGE = "Enter a valid mobile number";

/**
 * True for numbers that are obviously made up: all one digit (9999999999), a straight run up or
 * down (1234567890, 9876543210, 0123456789), or only one or two distinct digits (9898989898).
 * Checked on the subscriber part (the last 10 digits) so the country code does not hide it.
 */
export function isFakePhoneNumber(digits: string) {
  const d = digits.replace(/\D/g, "").slice(-10);
  if (d.length < 7) return true;
  if (new Set(d).size <= 2) return true;
  const steps = new Set<number>();
  for (let i = 1; i < d.length; i++) steps.add((Number(d[i]) - Number(d[i - 1]) + 10) % 10);
  // every step +1 (ascending, 9 wraps to 0) or every step -1 (descending)
  return steps.size === 1 && (steps.has(1) || steps.has(9));
}

/** Normalises an Indian or international mobile number to +<country><number>. Safe to use in the browser. */
export function normalizePhone(raw: string) {
  let p = raw.trim().replace(/[\s\-().]/g, "");
  if (/^0\d{10}$/.test(p)) p = p.slice(1);
  if (/^[6-9]\d{9}$/.test(p)) p = `+91${p}`; // 10-digit Indian mobile
  if (/^91[6-9]\d{9}$/.test(p)) p = `+${p}`;
  if (/^\d+$/.test(p)) throw new AppError(INVALID_MESSAGE);
  if (!/^\+[1-9]\d{7,14}$/.test(p)) throw new AppError(INVALID_MESSAGE);
  // +91 numbers must be a real Indian mobile: 10 digits starting 6-9
  if (p.startsWith("+91") && !/^\+91[6-9]\d{9}$/.test(p)) throw new AppError(INVALID_MESSAGE);
  if (isFakePhoneNumber(p)) throw new AppError(INVALID_MESSAGE);
  return p;
}

/**
 * The message for a rejected office number, or null when it is accepted. A company or college may give a
 * landline with its area code (044 2257 8000) or a toll-free number, as well as a mobile.
 */
export function officePhoneError(raw: string): string | null {
  const message = "Enter a valid phone number, with the area code for a landline";
  if (!/^\+?[\d\s\-().]+$/.test(raw.trim())) return message;
  const p = raw.replace(/[\s\-().]/g, "");
  const indian = p.startsWith("+") ? (p.startsWith("+91") ? p.slice(3).replace(/^0/, "") : null) : p.replace(/^(0|91(?=\d{10}$))/, "");
  if (indian === null) return phoneError(p) ? message : null;
  return (/^[1-9]\d{9}$/.test(indian) || /^1[89]00\d{6,7}$/.test(indian)) && !isFakePhoneNumber(indian) ? null : message;
}

/** The message for a rejected mobile number, or null when it is accepted. */
export function phoneError(raw: string): string | null {
  try {
    normalizePhone(raw);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : INVALID_MESSAGE;
  }
}

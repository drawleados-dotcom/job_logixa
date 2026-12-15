import { AppError } from "./errors";

export const PHONE_EXAMPLE = "97412 35680";
const INVALID_MESSAGE = `Enter a valid mobile number (e.g. ${PHONE_EXAMPLE} or +44 7700 900123)`;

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

/** Says how many digits were typed, so a missing or extra one is easy to spot. */
function lengthMessage(digits: string) {
  if (digits.length < 10) return `Enter a valid mobile number: it needs 10 digits, you typed ${digits.length}`;
  return `Enter a valid mobile number: 10 digits, or + and the country code (you typed ${digits.length} digits)`;
}

/** Normalises an Indian or international mobile number to +<country><number>. Safe to use in the browser. */
export function normalizePhone(raw: string) {
  let p = raw.trim().replace(/[\s\-().]/g, "");
  if (/^0\d{10}$/.test(p)) p = p.slice(1);
  if (/^\d{10}$/.test(p) && !/^[6-9]/.test(p)) throw new AppError("Indian mobile numbers start with 6, 7, 8 or 9");
  if (/^[6-9]\d{9}$/.test(p)) p = `+91${p}`; // 10-digit Indian mobile
  if (/^91[6-9]\d{9}$/.test(p)) p = `+${p}`;
  if (/^\d+$/.test(p)) throw new AppError(lengthMessage(p));
  if (!/^\+[1-9]\d{7,14}$/.test(p)) throw new AppError(INVALID_MESSAGE);
  // +91 numbers must be a real Indian mobile: 10 digits starting 6-9
  if (p.startsWith("+91") && !/^\+91[6-9]\d{9}$/.test(p)) throw new AppError(INVALID_MESSAGE);
  if (isFakePhoneNumber(p)) throw new AppError("This doesn't look like a real mobile number. Enter your own number.");
  return p;
}

/** The reason a mobile number is rejected, or null when it is accepted. */
export function phoneError(raw: string): string | null {
  try {
    normalizePhone(raw);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : INVALID_MESSAGE;
  }
}

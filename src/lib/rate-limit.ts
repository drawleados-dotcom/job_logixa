import { RateLimitError } from "./errors";

// Fixed-window in-memory limiter. Adequate for a single instance; for horizontally
// scaled deployments swap the Map for Redis/Upstash (same interface).
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit = 10, windowMs = 60_000) {
  if (process.env.DISABLE_RATE_LIMIT === "1") return;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > limit) throw new RateLimitError();
}

/** Forgets the tries so far, once one succeeded. */
export function clearRateLimit(key: string) { buckets.delete(key); }

export function resetRateLimits() { buckets.clear(); }

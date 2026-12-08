import { createPublicKey, verify, type KeyObject } from "node:crypto";
import { env } from "../env";
import { AppError } from "../errors";

/**
 * Verifies a Firebase Authentication ID token (RS256 JWT) without the Admin SDK or a service account:
 * signature against Google's published keys, then issuer / audience (the project), expiry, and that it
 * comes from a phone-number sign-in made within `maxAuthAgeSec` (a code entered just now).
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 */

const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const CLOCK_SKEW_SEC = 60;

type KeySource = (kid: string) => Promise<KeyObject | null>;

let cache: { keys: Map<string, KeyObject>; expires: number } | null = null;

const googleKeys: KeySource = async (kid) => {
  if (!cache || cache.expires < Date.now() || !cache.keys.has(kid)) {
    const res = await fetch(JWKS_URL, { cache: "no-store" });
    if (!res.ok) throw new AppError("Couldn't check the verification right now. Try again in a minute.", 503);
    const { keys } = (await res.json()) as { keys: (import("node:crypto").JsonWebKeyInput["key"] & { kid: string })[] };
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    cache = { keys: new Map(keys.map((k) => [k.kid, createPublicKey({ key: k, format: "jwk" })])), expires: Date.now() + maxAge * 1000 };
  }
  return cache.keys.get(kid) ?? null;
};

export type FirebasePhoneIdentity = { uid: string; phone: string; authTime: Date };

const invalid = () => new AppError("Mobile verification failed or expired. Request a new code.", 401, "INVALID_FIREBASE_TOKEN");

function decode<T>(part: string): T {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
  } catch {
    throw invalid();
  }
}

export async function verifyFirebasePhoneToken(
  idToken: string,
  opts: { maxAuthAgeSec?: number; projectId?: string; keys?: KeySource; now?: number } = {},
): Promise<FirebasePhoneIdentity> {
  const projectId = opts.projectId ?? env.firebaseProjectId;
  if (!projectId) throw new AppError("Mobile verification isn't set up on this server", 503);
  const parts = (idToken ?? "").split(".");
  if (parts.length !== 3 || idToken.length > 4096) throw invalid();
  const [h, p, s] = parts as [string, string, string];

  const header = decode<{ alg?: string; kid?: string }>(h);
  if (header.alg !== "RS256" || !header.kid) throw invalid();
  const key = await (opts.keys ?? googleKeys)(header.kid);
  if (!key || !verify("RSA-SHA256", Buffer.from(`${h}.${p}`), key, Buffer.from(s, "base64url"))) throw invalid();

  const c = decode<{ iss?: string; aud?: string; sub?: string; exp?: number; iat?: number; auth_time?: number; phone_number?: string; firebase?: { sign_in_provider?: string } }>(p);
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  const ok =
    c.iss === `https://securetoken.google.com/${projectId}` &&
    c.aud === projectId &&
    typeof c.sub === "string" && c.sub.length > 0 && c.sub.length <= 128 &&
    typeof c.exp === "number" && c.exp > now - CLOCK_SKEW_SEC &&
    typeof c.iat === "number" && c.iat <= now + CLOCK_SKEW_SEC &&
    typeof c.auth_time === "number" && c.auth_time <= now + CLOCK_SKEW_SEC &&
    c.firebase?.sign_in_provider === "phone" &&
    typeof c.phone_number === "string";
  if (!ok) throw invalid();
  if (now - c.auth_time! > (opts.maxAuthAgeSec ?? 15 * 60)) throw invalid();
  return { uid: c.sub!, phone: c.phone_number!, authTime: new Date(c.auth_time! * 1000) };
}

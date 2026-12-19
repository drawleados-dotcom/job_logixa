import { createPublicKey, createVerify, type JsonWebKey, type KeyObject } from "node:crypto";
import { AppError } from "../errors";
import { profileFromIdToken, type OAuthProfile } from "./oauth";

/**
 * Google's in-page sign-in ("Sign in with Google" button, Google Identity Services) hands the page an
 * ID token. Unlike the redirect flow's, it reaches us through the browser, so its signature is checked
 * against Google's published keys before anything in it is trusted.
 */
const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
let cache: { keys: Map<string, KeyObject>; until: number } | null = null;

async function googleKeys(refresh = false) {
  if (!refresh && cache && cache.until > Date.now()) return cache.keys;
  const res = await fetch(CERTS, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google keys: HTTP ${res.status}`);
  const body = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
  const keys = new Map<string, KeyObject>();
  for (const k of body.keys ?? []) if (k.kid && k.kty === "RSA") keys.set(k.kid, createPublicKey({ key: k, format: "jwk" }));
  // Google rotates its keys and says in Cache-Control how long these stay good.
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  cache = { keys, until: Date.now() + Math.min(maxAge, 86_400) * 1000 };
  return keys;
}

/** The Google account in an ID token from the browser: signature, issuer, audience, expiry and nonce all checked. */
export async function verifyGoogleIdToken(token: string, opts: { clientId: string; nonce: string }): Promise<OAuthProfile> {
  const [head, payload, signature] = token.split(".");
  if (!head || !payload || !signature) throw new AppError("Invalid sign-in response");
  let header: { alg?: unknown; kid?: unknown };
  try { header = JSON.parse(Buffer.from(head, "base64url").toString("utf8")); } catch { throw new AppError("Invalid sign-in response"); }
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new AppError("Invalid sign-in response");
  // A key Google has just started using isn't in the copy yet: fetch them again once.
  const key = (await googleKeys()).get(header.kid) ?? (await googleKeys(true)).get(header.kid);
  if (!key) throw new AppError("Invalid sign-in response");
  const valid = createVerify("RSA-SHA256").update(`${head}.${payload}`).verify(key, Buffer.from(signature, "base64url"));
  if (!valid) throw new AppError("Invalid sign-in response");
  return profileFromIdToken("google", token, opts);
}

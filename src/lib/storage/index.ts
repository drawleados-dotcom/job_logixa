import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../env";
import { hmac, randomToken, safeEqual } from "../crypto";
import { AppError } from "../errors";
import { FILE_RULES, type FileKind } from "../constants";
import { scanForMalware } from "./scan";

/**
 * Private file storage. All objects are private; access is only ever granted through
 * short-lived signed URLs that are minted *after* a server-side authorization check.
 */
export interface StorageAdapter {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  signedUrl(key: string, opts: { expiresIn: number; download?: string }): Promise<string>;
}

class LocalStorage implements StorageAdapter {
  private root = path.resolve(env.storageDir);
  private resolve(key: string) {
    const p = path.resolve(this.root, key);
    if (!p.startsWith(this.root + path.sep)) throw new AppError("Invalid storage key");
    return p;
  }
  async put(key: string, data: Buffer) {
    const p = this.resolve(key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, data);
  }
  async get(key: string) { return fs.readFile(this.resolve(key)); }
  async remove(key: string) { await fs.rm(this.resolve(key), { force: true }); }
  async signedUrl(key: string, { expiresIn, download }: { expiresIn: number; download?: string }) {
    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    const params = new URLSearchParams({ key, exp: String(exp) });
    if (download) params.set("dl", download);
    params.set("sig", signLocal(key, exp, download));
    return `/api/files?${params.toString()}`;
  }
}

export function signLocal(key: string, exp: number, download?: string) {
  return hmac(`${key}|${exp}|${download ?? ""}`);
}
export function verifyLocalSignature(key: string, exp: number, sig: string, download?: string) {
  if (!key || !exp || !sig) return false;
  if (exp < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(signLocal(key, exp, download), sig);
}

class SupabaseStorage implements StorageAdapter {
  private async client() {
    const { createClient } = await import("@supabase/supabase-js");
    if (!env.supabaseUrl || !env.supabaseServiceKey) throw new Error("Supabase storage is not configured (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
    return createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false } }).storage.from(env.supabaseBucket);
  }
  async put(key: string, data: Buffer, contentType: string) {
    const { error } = await (await this.client()).upload(key, data, { contentType, upsert: true });
    if (error) throw new Error(`Supabase upload failed: ${error.message}`);
  }
  async get(key: string) {
    const { data, error } = await (await this.client()).download(key);
    if (error || !data) throw new Error(`Supabase download failed: ${error?.message}`);
    return Buffer.from(await data.arrayBuffer());
  }
  async remove(key: string) {
    const { error } = await (await this.client()).remove([key]);
    if (error) throw new Error(`Supabase delete failed: ${error.message}`);
  }
  async signedUrl(key: string, { expiresIn, download }: { expiresIn: number; download?: string }) {
    const { data, error } = await (await this.client()).createSignedUrl(key, expiresIn, download ? { download } : undefined);
    if (error || !data) throw new Error(`Supabase signed URL failed: ${error?.message}`);
    return data.signedUrl;
  }
}

let adapter: StorageAdapter | undefined;
export function storage(): StorageAdapter {
  adapter ??= env.storageProvider === "supabase" ? new SupabaseStorage() : new LocalStorage();
  return adapter;
}

export const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".csv": "text/csv", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Validates an uploaded File against the rules for its kind and stores it. */
export async function saveUpload(file: File | null | undefined, kind: FileKind, prefix: string) {
  if (!file || typeof file === "string" || file.size === 0) throw new AppError("Please choose a file to upload");
  const rule = FILE_RULES[kind];
  const ext = path.extname(file.name).toLowerCase();
  if (!(rule.ext as readonly string[]).includes(ext)) throw new AppError(`Unsupported file type. Allowed: ${rule.ext.join(", ")}`);
  if (file.size > rule.maxBytes) throw new AppError(`File too large. Max ${Math.round(rule.maxBytes / 1024 / 1024)} MB`);
  const contentType = MIME_BY_EXT[ext] ?? file.type;
  if (!(rule.types as readonly string[]).includes(contentType)) throw new AppError("Unsupported file type");
  const data = Buffer.from(await file.arrayBuffer());
  // Magic-byte sniffing for the formats we accept, so a renamed executable is rejected.
  if (!sniff(data, ext)) throw new AppError("File content does not match its extension");
  await scanForMalware(data, file.name);
  const key = `${prefix}/${Date.now()}-${randomToken(6)}${ext}`;
  await storage().put(key, data, contentType);
  return { key, contentType, size: file.size, name: file.name };
}

function sniff(buf: Buffer, ext: string) {
  const startsWith = (...bytes: number[]) => bytes.every((b, i) => buf[i] === b);
  switch (ext) {
    case ".pdf": return startsWith(0x25, 0x50, 0x44, 0x46);
    case ".docx": case ".pptx": case ".xlsx": return startsWith(0x50, 0x4b);
    case ".png": return startsWith(0x89, 0x50, 0x4e, 0x47);
    case ".jpg": case ".jpeg": return startsWith(0xff, 0xd8, 0xff);
    case ".webp": return buf.subarray(8, 12).toString("ascii") === "WEBP";
    default: return true;
  }
}

/** Public-ish assets (logos/avatars/project images) get longer-lived signed URLs. */
export async function assetUrl(key?: string | null) {
  if (!key) return null;
  // 24–25 hours, ending on the hour: the URL stays the same between page refreshes, so the browser
  // keeps the cached image (pages that refresh themselves would otherwise reload every logo).
  const now = Math.floor(Date.now() / 1000);
  return storage().signedUrl(key, { expiresIn: 60 * 60 * 25 - (now % 3600) });
}
export async function privateUrl(key: string, download?: string) {
  return storage().signedUrl(key, { expiresIn: 60 * 10, download });
}

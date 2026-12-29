import "server-only";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";
import { AppError } from "./errors";
import "./validation/messages";

export type ActionResult<T = unknown> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string[] | undefined> };

/** Normalises any thrown error into a user-safe message. */
export function toActionError(e: unknown): Extract<ActionResult, { ok: false }> {
  if (e instanceof ZodError) {
    const flat = e.flatten();
    const first = Object.values(flat.fieldErrors).flat()[0] ?? flat.formErrors[0];
    return { ok: false, error: first ?? "Invalid input", code: "VALIDATION", fieldErrors: flat.fieldErrors as Record<string, string[]> };
  }
  if (e instanceof AppError) return { ok: false, error: e.message, code: e.code };
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return { ok: false, error: "A record with these details already exists", code: "CONFLICT" };
    if (e.code === "P2025") return { ok: false, error: "Record not found", code: "NOT_FOUND" };
    if (e.code === "P2003") return { ok: false, error: "Related record is missing or in use", code: "CONSTRAINT" };
  }
  console.error("[action] unexpected error", e);
  return { ok: false, error: "Something went wrong. Please try again.", code: "INTERNAL" };
}

export async function run<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message };
  } catch (e) {
    unstable_rethrow(e); // let Next.js redirect()/notFound() through
    return toActionError(e);
  }
}

/** FormData → plain object (repeated keys become arrays; files kept as File). */
export function formToObject(fd: FormData) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (k in out) out[k] = ([] as unknown[]).concat(out[k], v);
    else out[k] = v;
  }
  return out;
}

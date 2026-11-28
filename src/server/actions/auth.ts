"use server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { run } from "@/lib/action";
import { AppError, ForbiddenError } from "@/lib/errors";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { getActor, requestMeta, setSessionCookie } from "@/lib/auth/current";
import { requireActor } from "@/lib/auth/guards";
import {
  acceptAccountInvite, changePassword, createSession, emailIsSimulated, loginWithPassword, registerAccount,
  requestPasswordReset, resendVerification, resetPassword,
} from "@/lib/auth/service";
import { acceptOrgInvite } from "@/lib/services/org";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";
import {
  acceptInviteSchema, accountSchema, changePasswordSchema, forgotSchema, loginSchema, registerSchema, resetSchema,
  type RegisterInput,
} from "@/lib/validation/auth";
import { revalidatePath } from "next/cache";
import { safeNext } from "@/lib/redirects";

async function nextPathFor(userId: string, next?: string | null) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.role !== "SUPER_ADMIN" && !u.onboardedAt) return "/onboarding";
  return safeNext(next, u.role) ?? PORTAL_HOME[u.role];
}

export async function registerAction(values: RegisterInput) {
  return run(async () => {
    const input = registerSchema.parse(values);
    const meta = await requestMeta();
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const sb = await supabaseServer();
      const { data, error } = await sb.auth.signUp({ email: input.email, password: input.password, options: { emailRedirectTo: `${env.appUrl}/auth/callback` } });
      if (error || !data.user) throw new AppError(error?.message ?? "Sign up failed");
      await registerAccount(input, { externalAuthId: data.user.id, ip: meta.ip });
      return { email: input.email, devVerifyUrl: null as string | null };
    }
    const { verification } = await registerAccount(input, { ip: meta.ip });
    // In development without SMTP we surface the link so the flow is testable end-to-end.
    return { email: input.email, devVerifyUrl: emailIsSimulated() ? verification?.url ?? null : null };
  });
}

export async function loginAction(values: { email: string; password: string }, next?: string | null) {
  return run(async () => {
    const input = loginSchema.parse(values);
    const meta = await requestMeta();
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const sb = await supabaseServer();
      const { data, error } = await sb.auth.signInWithPassword(input);
      if (error || !data.user) throw new AppError("Invalid email or password", 401);
      const u = await db.user.findUnique({ where: { externalAuthId: data.user.id } });
      if (!u) throw new AppError("No JOB OS profile is linked to this account");
      if (u.status === "SUSPENDED") { await sb.auth.signOut(); throw new ForbiddenError("Your account has been suspended"); }
      if (data.user.email_confirmed_at && !u.emailVerifiedAt) await db.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date(data.user.email_confirmed_at) } });
      await db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
      return { redirectTo: await nextPathFor(u.id, next) };
    }
    const { user, token } = await loginWithPassword(input.email, input.password, meta);
    await setSessionCookie(token);
    return { redirectTo: await nextPathFor(user.id, next) };
  });
}

export async function resendVerificationAction(email: string) {
  return run(async () => {
    const r = await resendVerification(email);
    return { devVerifyUrl: emailIsSimulated() ? r?.url ?? null : null };
  }, "If the account exists and is unverified, a new link has been sent.");
}

export async function forgotPasswordAction(values: { email: string }) {
  return run(async () => {
    const { email } = forgotSchema.parse(values);
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      await (await supabaseServer()).auth.resetPasswordForEmail(email, { redirectTo: `${env.appUrl}/auth/callback?next=/reset-password` });
      return { devResetUrl: null as string | null };
    }
    const r = await requestPasswordReset(email);
    return { devResetUrl: emailIsSimulated() ? r?.url ?? null : null };
  }, "If an account exists for that email, a reset link has been sent.");
}

export async function resetPasswordAction(values: { token: string; password: string; confirm: string }) {
  return run(async () => {
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const { error } = await (await supabaseServer()).auth.updateUser({ password: values.password });
      if (error) throw new AppError(error.message);
      return true;
    }
    const v = resetSchema.parse(values);
    await resetPassword(v.token, v.password);
    return true;
  }, "Password updated. Please sign in.");
}

/** Handles both college-created student invites and organisation team invites. */
export async function acceptInviteAction(values: { token: string; name: string; password: string; confirm: string; kind: "account" | "org" }) {
  return run(async () => {
    const v = acceptInviteSchema.parse(values);
    const meta = await requestMeta();
    const user = values.kind === "org" ? await acceptOrgInvite(v.token, { name: v.name, password: v.password }) : await acceptAccountInvite(v.token, v.name, v.password);
    if (env.authProvider === "local") await setSessionCookie(await createSession(user.id, meta));
    return { redirectTo: await nextPathFor(user.id) };
  });
}

export async function changePasswordAction(values: { current: string; password: string; confirm: string }) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const v = changePasswordSchema.parse(values);
    if (env.authProvider === "supabase") throw new AppError("Password changes are managed by Supabase Auth – use 'Forgot password'.");
    await changePassword(actor.id, v.current, v.password);
    return true;
  }, "Password changed");
}

export async function updateAccountAction(values: { name: string }) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const v = accountSchema.parse(values);
    await db.user.update({ where: { id: actor.id }, data: { name: v.name } });
    revalidatePath("/", "layout");
    return true;
  }, "Account updated");
}

export async function uploadAvatarAction(fd: FormData) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const file = await saveUpload(fd.get("file") as File, "image", `avatars/${actor.id}`);
    await db.user.update({ where: { id: actor.id }, data: { avatarKey: file.key } });
    revalidatePath("/", "layout");
    return true;
  }, "Profile picture updated");
}

export async function signOutEverywhereAction() {
  return run(async () => {
    const actor = requireActor(await getActor());
    await db.session.deleteMany({ where: { userId: actor.id } });
    await audit({ actorId: actor.id, action: "user.sessions_revoked", entityType: "User", entityId: actor.id });
    return true;
  }, "Signed out of all sessions");
}

export async function demoLoginAction(email: string, next?: string | null) {
  return run(async () => {
    const { demoLogin } = await import("@/lib/demo");
    const { user, token } = await demoLogin(email, await requestMeta());
    await setSessionCookie(token);
    return { redirectTo: await nextPathFor(user.id, next) };
  });
}

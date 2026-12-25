"use server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { run } from "@/lib/action";
import { AppError, ForbiddenError } from "@/lib/errors";
import { getActor, requestMeta, setSessionCookie } from "@/lib/auth/current";
import { requireActor } from "@/lib/auth/guards";
import { accountType, signInPath } from "@/lib/auth/portal-paths";
import {
  acceptAccountInvite, changePassword, checkLoginPortal, completeMfaLogin, createSession, emailIsSimulated, loginWithPassword, registerAccount, showUnsentVerification,
  requestPasswordReset, resendVerification, resetPassword, startSession, findAccountByPhone, resetPasswordWithPhone,
} from "@/lib/auth/service";
import { MFA_COOKIE, SIGNUP_COOKIE, enabledProviders, isOAuthProvider, unlinkIdentity, unseal, type PendingSignup } from "@/lib/auth/oauth";
import { cookies } from "next/headers";
import { requestPhoneOtp, verifyPhoneOtp, verifyPhoneWithFirebase } from "@/lib/auth/phone";
import { firebasePasswordResetConfig } from "@/lib/firebase/config";
import { requestSignupEmailCode, verifySignupEmailCode } from "@/lib/auth/email-code";
import { beginMfaEnrollment, confirmMfaEnrollment, disableMfa } from "@/lib/auth/mfa";
import { sha256 } from "@/lib/crypto";
import { acceptOrgInvite } from "@/lib/services/org";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";
import {
  acceptInviteSchema, accountSchema, changePasswordSchema, forgotSchema, loginSchema, registerSchema, resetSchema, setPasswordSchema,
  type RegisterInput,
} from "@/lib/validation/auth";
import { revalidatePath } from "next/cache";
import { landingPath } from "@/lib/redirects";
import { requestPhoneLoginCode, verifyPhoneLoginCode } from "@/lib/auth/phone-login";

async function nextPathFor(userId: string, next?: string | null) {
  return landingPath(await db.user.findUniqueOrThrow({ where: { id: userId } }), next);
}

export async function registerAction(values: RegisterInput) {
  return run(async () => {
    const input = registerSchema.parse(values);
    const meta = await requestMeta();
    if (env.authProvider === "supabase") {
      if (!input.password) throw new AppError("Choose a password");
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const sb = await supabaseServer();
      const { data, error } = await sb.auth.signUp({ email: input.email, password: input.password, options: { emailRedirectTo: `${env.appUrl}/auth/callback` } });
      if (error || !data.user) throw new AppError(error?.message ?? "Sign up failed");
      await registerAccount(input, { externalAuthId: data.user.id, ip: meta.ip });
      return { email: input.email, devVerifyUrl: null as string | null, redirectTo: null as string | null };
    }
    const store = await cookies();
    // The social account the callback left in the signup cookie, connected on the form. Not used when
    // they sign up with email and password.
    let pending = unseal<PendingSignup>(store.get(SIGNUP_COOKIE)?.value);
    if (pending && !isOAuthProvider(pending.provider)) pending = null;
    if (input.manual) pending = null;
    if (!input.password && !pending) throw new AppError("Choose a password");
    // They connected an account, but it's gone: say so instead of creating the account without it.
    if (!input.manual && !pending && enabledProviders().length) {
      throw new AppError("Your connected account has expired. Connect it again, or sign up without it.");
    }
    // The email is confirmed before the account exists (the 6-digit code, or a social account), so they're signed straight in.
    const { user } = await registerAccount(input, { ip: meta.ip, identity: pending ?? undefined, requireConfirmedEmail: true });
    store.delete(SIGNUP_COOKIE);
    await setSessionCookie(await startSession(user.id, meta, pending?.provider));
    return { email: input.email, devVerifyUrl: null as string | null, redirectTo: landingPath(user) as string | null };
  });
}

/** Sign-up form: emails a 6-digit code to confirm the address. `devCode` only when email can't be delivered. */
export async function sendSignupEmailCodeAction(email: string) {
  return run(async () => {
    const { email: to, code } = await requestSignupEmailCode(email, (await requestMeta()).ip);
    return { email: to, devCode: showUnsentVerification() ? code : null };
  });
}

/** Sign-up form: checks the code and returns the proof that goes back with the registration. */
export async function verifySignupEmailCodeAction(email: string, code: string) {
  return run(() => verifySignupEmailCode(email, code));
}

/** Drops the social account waiting on the sign-up form ("use a different method"). */
export async function cancelProviderSignupAction() {
  return run(async () => {
    (await cookies()).delete(SIGNUP_COOKIE);
    return true;
  });
}

/** `portal`: "admin" from the admin sign-in at /admin; anything else is the /login page, which refuses admin accounts. */
export async function loginAction(values: { email: string; password: string }, next?: string | null, portal?: string) {
  return run(async () => {
    const input = loginSchema.parse(values);
    // The sign-in page's kind of account (?as=), or "admin"; an unknown one still keeps administrators out.
    const page = portal === "admin" ? "admin" : accountType(portal) ?? "app";
    const meta = await requestMeta();
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const sb = await supabaseServer();
      const { data, error } = await sb.auth.signInWithPassword(input);
      if (error || !data.user) throw new AppError("Invalid email or password", 401);
      const u = await db.user.findFirst({ where: { externalAuthId: data.user.id } });
      if (!u) throw new AppError("No Talentsphere profile is linked to this account");
      if (u.status === "SUSPENDED") { await sb.auth.signOut(); throw new ForbiddenError("Your account has been suspended"); }
      try { checkLoginPortal(u.role, page); } catch (e) { await sb.auth.signOut(); throw e; }
      if (data.user.email_confirmed_at && !u.emailVerifiedAt) await db.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date(data.user.email_confirmed_at) } });
      await db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
      return { redirectTo: await nextPathFor(u.id, next) };
    }
    const { user, token, mfaChallenge } = await loginWithPassword(input.email, input.password, meta, page);
    if (mfaChallenge) return { mfaRequired: true as const, challenge: mfaChallenge, redirectTo: null };
    await setSessionCookie(token!);
    return { mfaRequired: false as const, challenge: null, redirectTo: await nextPathFor(user.id, next) };
  });
}

/** "Login with phone", step 1: texts a code if an account of the page's kind (?as=) uses the number. */
export async function requestPhoneLoginCodeAction(phone: string, as: string) {
  return run(async () => {
    const type = accountType(as);
    if (!type || env.authProvider !== "local") throw new AppError("Sign in with your email and password here.");
    return requestPhoneLoginCode(phone, type, (await requestMeta()).ip);
  });
}

/** "Login with phone", step 2: the code signs in (or asks for the two-factor code, like a password). */
export async function phoneLoginAction(phone: string, code: string, as: string, next?: string | null) {
  return run(async () => {
    const type = accountType(as);
    if (!type || env.authProvider !== "local") throw new AppError("Sign in with your email and password here.");
    const { user, token, mfaChallenge } = await verifyPhoneLoginCode(phone, code, type, await requestMeta());
    if (mfaChallenge) return { mfaRequired: true as const, challenge: mfaChallenge, redirectTo: null };
    await setSessionCookie(token!);
    return { mfaRequired: false as const, challenge: null, redirectTo: await nextPathFor(user.id, next) };
  });
}

/** Second step of sign-in for accounts with two-factor authentication. */
export async function mfaLoginAction(challenge: string, code: string, next?: string | null) {
  return run(async () => {
    const { user, token } = await completeMfaLogin(challenge, code, await requestMeta());
    (await cookies()).delete(MFA_COOKIE); // set after a social sign-in
    await setSessionCookie(token);
    return { redirectTo: await nextPathFor(user.id, next) };
  });
}

// ───────── Mobile number verification (OTP) ─────────

export async function requestPhoneOtpAction(phone?: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    return requestPhoneOtp(actor.id, phone);
  }, "Verification code sent");
}

export async function verifyPhoneOtpAction(code: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const r = await verifyPhoneOtp(actor.id, code);
    revalidatePath("/", "layout");
    return r;
  }, "Mobile number verified");
}

/** Firebase sent and checked the SMS code in the browser; `idToken` is the proof from that sign-in. */
export async function verifyPhoneFirebaseAction(idToken: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const r = await verifyPhoneWithFirebase(actor.id, String(idToken));
    revalidatePath("/", "layout");
    return r;
  }, "Mobile number verified");
}

// ───────── Two-factor authentication ─────────

export async function beginMfaAction() {
  return run(async () => {
    const actor = requireActor(await getActor());
    const { secret, uri } = await beginMfaEnrollment(actor.id);
    const QR = await import("qrcode");
    return { secret, uri, qr: await QR.toDataURL(uri, { margin: 1, width: 220 }) };
  });
}

export async function confirmMfaAction(code: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const r = await confirmMfaEnrollment(actor.id, code);
    revalidatePath("/", "layout");
    return r;
  }, "Two-factor authentication enabled");
}

export async function disableMfaAction(password: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    await disableMfa(actor.id, password);
    revalidatePath("/", "layout");
    return true;
  }, "Two-factor authentication turned off");
}

/** Signs out one session (device) of the current user. */
export async function revokeSessionAction(sessionId: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const r = await db.session.deleteMany({ where: { id: sessionId, userId: actor.id } });
    if (!r.count) throw new AppError("Session not found");
    await audit({ actorId: actor.id, action: "user.session_revoked", entityType: "Session", entityId: sessionId });
    revalidatePath("/account/security");
    return true;
  }, "Session signed out");
}

/** Signs out all other sessions, keeping the current one. */
export async function signOutOtherSessionsAction() {
  return run(async () => {
    const actor = requireActor(await getActor());
    const { readSessionCookie } = await import("@/lib/auth/current");
    const current = await readSessionCookie();
    const r = await db.session.deleteMany({ where: { userId: actor.id, ...(current ? { tokenHash: { not: sha256(current) } } : {}) } });
    await audit({ actorId: actor.id, action: "user.other_sessions_revoked", entityType: "User", entityId: actor.id, meta: { count: r.count } });
    revalidatePath("/account/security");
    return r.count;
  }, "Signed out of other devices");
}

export async function resendVerificationAction(email: string) {
  return run(async () => {
    const r = await resendVerification(email);
    return { devVerifyUrl: showUnsentVerification() ? r?.url ?? null : null };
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

/** Forgot password by mobile number, step 1: after the Firebase SMS code, the account it unlocks (email masked). */
export async function findAccountByPhoneAction(idToken: string) {
  return run(async () => {
    if (!firebasePasswordResetConfig()) throw new AppError("Resetting by mobile number isn't available. Use your email instead.");
    return findAccountByPhone(String(idToken));
  });
}

/** The sign-in page of the account whose password was just reset. */
async function signInAfterReset(userId: string) {
  const { role } = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
  return signInPath(role, { reset: "1" });
}

/** Forgot password by mobile number, step 2: the new password. */
export async function resetPasswordByPhoneAction(idToken: string, values: { password: string; confirm: string }) {
  return run(async () => {
    if (!firebasePasswordResetConfig()) throw new AppError("Resetting by mobile number isn't available. Use your email instead.");
    const v = setPasswordSchema.parse(values);
    return { signIn: await signInAfterReset(await resetPasswordWithPhone(String(idToken), v.password)) };
  }, "Password updated. Please sign in.");
}

export async function resetPasswordAction(values: { token: string; password: string; confirm: string }) {
  return run(async () => {
    if (env.authProvider === "supabase") {
      const { supabaseServer } = await import("@/lib/auth/supabase");
      const { error } = await (await supabaseServer()).auth.updateUser({ password: values.password });
      if (error) throw new AppError(error.message);
      return { signIn: signInPath((await getActor())?.role, { reset: "1" }) };
    }
    const v = resetSchema.parse(values);
    return { signIn: await signInAfterReset(await resetPassword(v.token, v.password)) };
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

/** First password for an account that signs in with a social account. */
export async function setPasswordAction(values: { password: string; confirm: string }) {
  return run(async () => {
    const actor = requireActor(await getActor());
    const v = setPasswordSchema.parse(values);
    if (actor.hasPassword) throw new AppError("This account already has a password. Change it instead.");
    await changePassword(actor.id, undefined, v.password);
    revalidatePath("/", "layout");
    return true;
  }, "Password set. You can now also sign in with your email and password.");
}

/** Disconnects a social account from the current account. */
export async function unlinkIdentityAction(provider: string) {
  return run(async () => {
    const actor = requireActor(await getActor());
    if (!isOAuthProvider(provider)) throw new AppError("Unknown sign-in method");
    await unlinkIdentity(actor.id, provider);
    revalidatePath("/", "layout");
    return true;
  }, "Disconnected");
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

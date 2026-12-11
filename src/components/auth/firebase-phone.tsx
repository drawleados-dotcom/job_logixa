"use client";
import * as React from "react";
import type { ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import { normalizePhone } from "@/lib/phone-format";

/** Same shape as lib/firebase/config.ts (that module is server-only). */
export type FirebaseWebConfig = { apiKey: string; authDomain: string; projectId: string; appId?: string };

const MESSAGES: Record<string, string> = {
  "auth/invalid-phone-number": "Enter a valid mobile number (e.g. 97412 35680 or +44 7700 900123)",
  "auth/missing-phone-number": "Enter your mobile number",
  "auth/too-many-requests": "Too many attempts from this device. Try again later.",
  "auth/quota-exceeded": "We can't send more codes right now. Try again later.",
  "auth/invalid-verification-code": "Incorrect code. Check the SMS and try again.",
  "auth/missing-verification-code": "Enter the 6-digit code",
  "auth/code-expired": "This code has expired. Request a new one.",
  "auth/session-expired": "This code has expired. Request a new one.",
  "auth/captcha-check-failed": "The security check failed. Reload the page and try again.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
  "auth/operation-not-allowed": "SMS codes aren't enabled for this site yet. Contact support.",
  "auth/billing-not-enabled": "SMS codes aren't enabled for this site yet. Contact support.",
  "auth/unauthorized-domain": "SMS codes aren't enabled for this site's address yet. Contact support.",
  "auth/invalid-app-credential": "The security check failed. Reload the page and try again.",
};

export function firebaseErrorMessage(e: unknown) {
  const code = (e as { code?: string })?.code;
  if (code && MESSAGES[code]) return MESSAGES[code];
  return e instanceof Error && !code ? e.message : "Couldn't send or check the code. Try again.";
}

async function firebaseAuth(config: FirebaseWebConfig) {
  const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  const app = getApps().find((a) => a.name === "logixa-otp") ?? initializeApp(config, "logixa-otp");
  const auth = getAuth(app);
  auth.useDeviceLanguage();
  return auth;
}

/**
 * Sends an SMS code with Firebase and, once the person enters it, returns a Firebase ID token for the
 * server to check. Render `recaptcha` once in the form (an invisible reCAPTCHA lives there).
 */
export function useFirebasePhoneOtp(config: FirebaseWebConfig) {
  const holder = React.useRef<HTMLDivElement>(null);
  const verifier = React.useRef<RecaptchaVerifier | null>(null);
  const confirmation = React.useRef<ConfirmationResult | null>(null);
  const [sentTo, setSentTo] = React.useState<string | null>(null);

  const clearVerifier = () => {
    verifier.current?.clear();
    verifier.current = null;
    if (holder.current) holder.current.innerHTML = "";
  };
  React.useEffect(() => clearVerifier, []);

  /** Throws a readable Error on failure. Returns the number in +<country><number> form. */
  const send = React.useCallback(async (raw: string) => {
    const phone = normalizePhone(raw);
    const auth = await firebaseAuth(config);
    const { RecaptchaVerifier, signInWithPhoneNumber } = await import("firebase/auth");
    try {
      if (!verifier.current) {
        // A fresh element each time: a reCAPTCHA can only be rendered into an element once.
        const el = document.createElement("div");
        holder.current!.appendChild(el);
        verifier.current = new RecaptchaVerifier(auth, el, { size: "invisible" });
      }
      confirmation.current = await signInWithPhoneNumber(auth, phone, verifier.current);
      setSentTo(phone);
      return phone;
    } catch (e) {
      clearVerifier(); // a used / failed reCAPTCHA can't be reused
      throw new Error(firebaseErrorMessage(e));
    }
  }, [config]);

  /** Checks the code with Firebase and returns the ID token. Signs out of Firebase straight away. */
  const confirm = React.useCallback(async (code: string) => {
    if (!confirmation.current) throw new Error("Request a code first");
    try {
      const cred = await confirmation.current.confirm(code.replace(/\s/g, ""));
      const token = await cred.user.getIdToken();
      void (await firebaseAuth(config)).signOut();
      return token;
    } catch (e) {
      throw new Error(firebaseErrorMessage(e));
    }
  }, [config]);

  const reset = React.useCallback(() => { confirmation.current = null; setSentTo(null); }, []);
  const recaptcha = <div ref={holder} aria-hidden="true" />;
  return { send, confirm, reset, sentTo, recaptcha };
}

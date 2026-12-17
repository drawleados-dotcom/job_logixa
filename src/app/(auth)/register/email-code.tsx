"use client";
import * as React from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { registerSchema } from "@/lib/validation/auth";
import { CheckCircle2, Loader2, Mail, MailCheck } from "lucide-react";
import { sendSignupEmailCodeAction, verifySignupEmailCodeAction } from "@/server/actions/auth";
import { Field } from "@/components/app/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Confirms the sign-up email with a 6-digit code before the account is created. The state lives in
 * the register form (it outlasts the student steps); `EmailCodeInput` and `EmailCodePanel` show it.
 * The proof from the server goes into the form's `emailProof` field.
 */

const RESEND_AFTER_S = 30;
const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

type Form = UseFormReturn<z.input<typeof registerSchema>, any, z.infer<typeof registerSchema>>;

export function useEmailCode(form: Form) {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [confirmed, setConfirmed] = React.useState<string | null>(null);
  const [devCode, setDevCode] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);
  const [sending, startSending] = React.useTransition();
  const [verifying, startVerifying] = React.useTransition();
  const codeRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const email = norm(form.watch("email"));
  /** A code was sent to the address now in the field (editing the address hides the code box). */
  const waiting = !confirmed && !!sentTo && sentTo === email;

  const send = () => startSending(async () => {
    if (!(await form.trigger("email"))) return void form.setFocus("email");
    const r = await sendSignupEmailCodeAction(form.getValues("email"));
    if (!r.ok) return void form.setError("email", { message: r.error });
    setSentTo(r.data.email); setDevCode(r.data.devCode); setCode(""); setCodeError(null); setCooldown(RESEND_AFTER_S);
    form.clearErrors(["email", "emailProof"]);
    requestAnimationFrame(() => codeRef.current?.focus());
  });

  const verify = (value = code) => startVerifying(async () => {
    if (!sentTo) return;
    const r = await verifySignupEmailCodeAction(sentTo, value);
    if (!r.ok) {
      setCodeError(r.error); setCode("");
      requestAnimationFrame(() => codeRef.current?.focus());
      return;
    }
    form.setValue("email", r.data.email);
    form.setValue("emailProof", r.data.proof);
    form.clearErrors(["email", "emailProof"]);
    setConfirmed(r.data.email); setSentTo(null); setDevCode(null); setCode(""); setCodeError(null);
  });

  const typeCode = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, 6);
    setCode(v); setCodeError(null);
    if (v.length === 6 && !verifying) verify(v); // pasted or typed the last digit: check it straight away
  };

  /** Back to an unconfirmed address the user can edit (also when the server turned the proof down). */
  const reset = React.useCallback(() => {
    setConfirmed(null); setSentTo(null); setDevCode(null); setCode(""); setCodeError(null);
    form.setValue("emailProof", "");
  }, [form]);
  const changeEmail = () => { reset(); requestAnimationFrame(() => form.setFocus("email")); };

  /** Before moving on: true when confirmed, otherwise points at what's missing. */
  const check = ({ focus = true } = {}) => {
    if (confirmed && confirmed === email) return true;
    if (!form.getFieldState("email").error) {
      form.setError("email", { message: waiting ? "Enter the 6-digit code we emailed you" : "Confirm your email: send a code and enter it below" });
    }
    if (focus) {
      if (waiting) codeRef.current?.focus();
      else form.setFocus("email");
    }
    return false;
  };

  return { email, sentTo, confirmed, devCode, code, codeError, cooldown, sending, verifying, waiting, codeRef, send, verify, typeCode, reset, changeEmail, check };
}

export type EmailCode = ReturnType<typeof useEmailCode>;

/** The email field with a "Send code" button inside it, and "Verified" once the code is checked. */
export function EmailCodeInput({ form, ec, label }: { form: Form; ec: EmailCode; label: string }) {
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const isConfirmed = !!ec.confirmed;
  const error = errors.email?.message ?? errors.emailProof?.message;
  return (
    <div className="space-y-1.5">
      <Field label={label} required error={error}>
        <div className="relative">
          <Input
            type="email"
            autoComplete="email"
            readOnly={isConfirmed}
            aria-invalid={!!error || undefined}
            onKeyDown={(e) => { if (e.key === "Enter" && !isConfirmed && !ec.waiting) { e.preventDefault(); ec.send(); } }}
            className={cn(isConfirmed ? "pr-28 text-muted-foreground" : !ec.waiting && "pr-[6.75rem]")} // room for the button, when there is one
            {...form.register("email")}
          />
          {isConfirmed ? (
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center gap-1.5 text-xs font-semibold text-brand-teal">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Verified
            </span>
          ) : !ec.waiting && (
            <button
              type="button"
              onClick={ec.send}
              disabled={ec.sending}
              className="absolute inset-y-1.5 right-1.5 flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              {ec.sending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />} Send code
            </button>
          )}
        </div>
      </Field>
      {!error && (
        <p className="text-xs text-muted-foreground">
          {isConfirmed
            ? <>Email confirmed. <button type="button" onClick={ec.changeEmail} className="font-medium text-primary hover:underline">Change email</button></>
            : ec.waiting ? "Code sent. Enter it in the box." : "We'll email you a 6-digit code to confirm it"}
        </p>
      )}
    </div>
  );
}

/** Where the code is typed, under the email row while a code is on its way. */
export function EmailCodePanel({ ec, className }: { ec: EmailCode; className?: string }) {
  if (!ec.waiting) return null;
  return (
    <div role="group" aria-labelledby="email-code-title" className={cn("space-y-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/[0.05] p-4", className)}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><MailCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
        <div className="min-w-0 text-sm">
          <p id="email-code-title" className="font-medium">Enter the 6-digit code sent to <b className="break-words">{ec.sentTo}</b></p>
          <p className="mt-0.5 text-xs text-muted-foreground">It expires in 10 minutes. Not in your inbox? Check spam or promotions.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:pl-12">
        <Input
          ref={ec.codeRef}
          value={ec.code}
          onChange={(e) => ec.typeCode(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (ec.code.length === 6) ec.verify(); } }}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          aria-label="6-digit code"
          aria-invalid={!!ec.codeError || undefined}
          aria-describedby={ec.codeError ? "email-code-error" : undefined}
          className={cn("w-40 text-center font-mono text-lg tracking-[0.45em] placeholder:tracking-[0.45em] placeholder:text-muted-foreground/40", ec.codeError && "border-destructive")}
        />
        <Button type="button" onClick={() => ec.verify()} loading={ec.verifying} disabled={ec.code.length !== 6}>Verify</Button>
      </div>
      {ec.codeError && <p id="email-code-error" role="alert" className="text-xs text-destructive sm:pl-12">{ec.codeError}</p>}
      <p className="text-xs text-muted-foreground sm:pl-12">
        Didn&apos;t get it?{" "}
        {ec.cooldown > 0
          ? <span>Resend in {ec.cooldown}s</span>
          : <button type="button" onClick={ec.send} disabled={ec.sending} className="font-medium text-primary hover:underline disabled:opacity-60">Resend code</button>}
        {" · "}
        <button type="button" onClick={ec.changeEmail} className="font-medium text-primary hover:underline">Change email</button>
      </p>
      {ec.devCode && (
        <p className="rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs sm:ml-12">
          <b>Email isn&apos;t set up on this server yet,</b> so the message was saved instead of being sent. Your code: <b className="font-mono tracking-widest">{ec.devCode}</b>
        </p>
      )}
    </div>
  );
}

/**
 * Sign-up's first screen: the email and "Send OTP", then the 6-digit code. The rest of the form opens
 * once the address is confirmed ("Change email" there comes back here).
 */
export function VerifyEmailFirst({ form, ec, label }: { form: Form; ec: EmailCode; label: string }) {
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const error = errors.email?.message ?? errors.emailProof?.message;
  return (
    <div className="space-y-4">
      <Field label={label} required error={error}>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="email" autoComplete="email" placeholder="Enter your email" readOnly={ec.waiting} aria-invalid={!!error || undefined}
            className={cn("pl-10", ec.waiting && "text-muted-foreground")} {...form.register("email")} />
        </div>
      </Field>
      {ec.waiting
        ? <EmailCodePanel ec={ec} />
        : <Button type="button" size="lg" className="w-full" loading={ec.sending} onClick={ec.send}>Send OTP</Button>}
    </div>
  );
}

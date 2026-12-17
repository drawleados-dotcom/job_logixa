"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Smartphone } from "lucide-react";
import type { AccountType } from "@/lib/auth/portal-paths";
import { phoneLoginAction, requestPhoneLoginCodeAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * "Login with phone": the mobile number, Send OTP, then the 6-digit code. Whether an account uses the
 * number is never said, so the code step reads "if an account uses…". `onMfa`: the account has two-factor
 * authentication, so the sign-in page asks for that code next.
 */
export function PhoneLogin({ type, next, onMfa, onBack }: { type: AccountType; next?: string; onMfa: (challenge: string) => void; onBack: () => void }) {
  const router = useRouter();
  const [phone, setPhone] = React.useState("");
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [devCode, setDevCode] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    start(async () => {
      setError(null);
      const r = await requestPhoneLoginCodeAction(phone, type);
      if (!r.ok) return setError(r.error);
      setSentTo(r.data.phone); setDevCode(r.data.devCode); setCode("");
    });
  };
  const verify = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!sentTo || code.length !== 6) return;
    start(async () => {
      setError(null);
      const r = await phoneLoginAction(sentTo, code, type, next);
      if (!r.ok) { setError(r.error); setCode(""); return; }
      if (r.data.mfaRequired) onMfa(r.data.challenge);
      else router.push(r.data.redirectTo!);
    });
  };

  return (
    <div className="space-y-4">
      {!sentTo ? (
        <form onSubmit={send} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="login-phone">Mobile number</Label>
            <div className="relative">
              <Smartphone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="login-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="Enter your mobile number" value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }} className="pl-10" autoFocus />
            </div>
            <p className="text-xs text-muted-foreground">The mobile number verified on your account. Indian numbers can be entered without +91.</p>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={pending} disabled={!phone.trim()}>Send OTP</Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4" noValidate>
          <p className="rounded-xl border bg-muted/40 p-3 text-sm">If an account uses <b>{sentTo}</b>, we&apos;ve texted it a 6-digit code. It expires in 10 minutes.</p>
          <div className="space-y-1.5">
            <Label htmlFor="login-code">6-digit code</Label>
            <Input id="login-code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(null); }}
              inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" autoFocus
              className="text-center font-mono text-lg tracking-[0.45em] placeholder:tracking-[0.45em] placeholder:text-muted-foreground/40" />
          </div>
          {devCode && (
            <p className="rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs">
              <b>SMS isn&apos;t set up on this server,</b> so the message wasn&apos;t sent. Your code: <b className="font-mono tracking-widest">{devCode}</b>
            </p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={pending} disabled={code.length !== 6}>Verify and sign in</Button>
          <p className="text-center text-xs text-muted-foreground">
            Didn&apos;t get it?{" "}
            <button type="button" onClick={() => send()} disabled={pending} className="font-medium text-primary hover:underline disabled:opacity-60">Resend code</button>
            {" · "}
            <button type="button" onClick={() => { setSentTo(null); setCode(""); setDevCode(null); setError(null); }} className="font-medium text-primary hover:underline">Use another number</button>
          </p>
        </form>
      )}
      <button type="button" onClick={onBack} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">← Sign in with email and password</button>
    </div>
  );
}

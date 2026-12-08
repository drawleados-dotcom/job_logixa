"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { beginMfaAction, confirmMfaAction, disableMfaAction, requestPhoneOtpAction, verifyPhoneFirebaseAction, verifyPhoneOtpAction } from "@/server/actions/auth";
import { useFirebasePhoneOtp, type FirebaseWebConfig } from "@/components/auth/firebase-phone";

type PhoneProps = { phone: string | null; verified: boolean; onVerified?: () => void; compact?: boolean };
type PhoneOtp = {
  send: (number: string) => Promise<{ phone: string; devCode?: string | null }>;
  verify: (code: string) => Promise<void>;
  extra?: React.ReactNode;
};

/**
 * Mobile number + OTP verification. Used in onboarding and account settings.
 * With `firebase` (FIREBASE_* set on the server) Firebase sends and checks the SMS code; otherwise Logixa does (lib/sms.ts).
 */
export function PhoneVerification({ firebase, ...p }: PhoneProps & { firebase?: FirebaseWebConfig | null }) {
  return firebase ? <FirebasePhoneVerification {...p} config={firebase} /> : <ServerPhoneVerification {...p} />;
}

function ServerPhoneVerification(p: PhoneProps) {
  const otp: PhoneOtp = {
    send: async (number) => { const r = await requestPhoneOtpAction(number); if (!r.ok) throw new Error(r.error); return r.data; },
    verify: async (code) => { const r = await verifyPhoneOtpAction(code); if (!r.ok) throw new Error(r.error); },
  };
  return <PhoneVerificationForm {...p} otp={otp} />;
}

function FirebasePhoneVerification({ config, ...p }: PhoneProps & { config: FirebaseWebConfig }) {
  const fb = useFirebasePhoneOtp(config);
  const otp: PhoneOtp = {
    send: async (number) => ({ phone: await fb.send(number) }),
    verify: async (code) => { const r = await verifyPhoneFirebaseAction(await fb.confirm(code)); if (!r.ok) throw new Error(r.error); },
    extra: fb.recaptcha,
  };
  return <PhoneVerificationForm {...p} otp={otp} />;
}

function PhoneVerificationForm({ phone, verified, onVerified, compact, otp }: PhoneProps & { otp: PhoneOtp }) {
  const router = useRouter();
  const [number, setNumber] = React.useState(phone ?? "");
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [devCode, setDevCode] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [pending, start] = React.useTransition();
  const [done, setDone] = React.useState(verified);

  const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
  const send = () => start(async () => {
    try {
      const r = await otp.send(number);
      setSentTo(r.phone); setDevCode(r.devCode ?? null); setCode(""); setDone(false);
      toast.success(`Code sent to ${r.phone}`);
    } catch (e) { toast.error(message(e)); }
  });
  const verify = () => start(async () => {
    try { await otp.verify(code); } catch (e) { return void toast.error(message(e)); }
    toast.success("Mobile number verified"); setDone(true); setSentTo(null); onVerified?.(); router.refresh();
  });

  if (done && !sentTo)
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 font-medium text-success"><CheckCircle2 className="h-4 w-4" /> {phone ?? number} verified</span>
        {!compact && <Button size="sm" variant="ghost" onClick={() => setDone(false)}>Change number</Button>}
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="otp-phone">Mobile number</Label>
        <div className="flex gap-2">
          <Input id="otp-phone" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="98765 43210" inputMode="tel" autoComplete="tel" />
          <Button type="button" variant="outline" onClick={send} loading={pending && !sentTo}><Smartphone className="h-4 w-4" /> {sentTo ? "Resend" : "Send code"}</Button>
        </div>
        <p className="text-xs text-muted-foreground">We&apos;ll text a 6-digit code. Indian numbers can be entered without +91.</p>
      </div>
      {sentTo && (
        <div className="space-y-1.5">
          <Label htmlFor="otp-code">Code sent to {sentTo}</Label>
          <div className="flex gap-2">
            <Input id="otp-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" />
            <Button type="button" onClick={verify} loading={pending} disabled={code.length !== 6}>Verify</Button>
          </div>
          {devCode && <p className="rounded-xl border border-warning/40 bg-warning/10 p-2 text-xs"><b>SMS isn&apos;t set up on this server yet.</b> Your code: <b className="font-mono">{devCode}</b></p>}
          {otp.extra}
    </div>
      )}
      {otp.extra}
    </div>
  );
}

/** Two-factor authentication (TOTP) enrolment and removal. */
/** `hasPassword`: false for Google / Microsoft-only accounts, which confirm turning it off with a code instead. */
export function MfaSettings({ enabled, hasPassword = true }: { enabled: boolean; hasPassword?: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = React.useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = React.useState("");
  const [recovery, setRecovery] = React.useState<string[] | null>(null);
  const [password, setPassword] = React.useState("");
  const [pending, start] = React.useTransition();

  if (recovery)
    return (
      <div className="space-y-3 text-sm">
        <p className="flex items-center gap-2 font-medium text-success"><ShieldCheck className="h-4 w-4" /> Two-factor authentication is on.</p>
        <p>Save these recovery codes somewhere safe. Each works once if you lose your phone. They won&apos;t be shown again.</p>
        <ul className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-3 font-mono text-xs">{recovery.map((r) => <li key={r}>{r}</li>)}</ul>
        <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(recovery.join("\n")); toast.success("Copied"); }}>Copy codes</Button>
        <Button size="sm" className="ml-2" onClick={() => { setRecovery(null); router.refresh(); }}>Done</Button>
      </div>
    );
  if (enabled)
    return (
      <div className="space-y-3 text-sm">
        <p className="flex items-center gap-2 font-medium text-success"><ShieldCheck className="h-4 w-4" /> Two-factor authentication is on.</p>
        <div className="space-y-1.5"><Label htmlFor="mfa-pw">{hasPassword ? "Enter your password to turn it off" : "Enter a code from your authenticator app to turn it off"}</Label>
          <div className="flex gap-2">{hasPassword
            ? <Input id="mfa-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            : <Input id="mfa-pw" value={password} onChange={(e) => setPassword(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" />}
            <Button variant="outline" loading={pending} disabled={!password} onClick={() => start(async () => { const r = await disableMfaAction(password); if (r.ok) { toast.success(r.message); setPassword(""); router.refresh(); } else toast.error(r.error); })}>Turn off</Button></div>
        </div>
      </div>
    );
  if (!setup)
    return (
      <div className="space-y-3 text-sm">
        <p className="text-muted-foreground">Protect your account with a code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy) each time you sign in, with your password or with Google / Microsoft.</p>
        <Button loading={pending} onClick={() => start(async () => { const r = await beginMfaAction(); if (r.ok) setSetup(r.data); else toast.error(r.error); })}><ShieldCheck className="h-4 w-4" /> Set up two-factor authentication</Button>
      </div>
    );
  return (
    <div className="space-y-3 text-sm">
      <p>1. Scan this QR code with your authenticator app.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} className="rounded-xl border bg-white p-1" />
      <p className="text-xs text-muted-foreground">Can&apos;t scan? Enter this key manually: <span className="select-all font-mono">{setup.secret.match(/.{1,4}/g)?.join(" ")}</span></p>
      <p>2. Enter the 6-digit code it shows.</p>
      <div className="flex gap-2">
        <Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" aria-label="Authenticator code" />
        <Button loading={pending} disabled={code.length !== 6} onClick={() => start(async () => { const r = await confirmMfaAction(code); if (r.ok) { setRecovery(r.data.recovery); setSetup(null); } else toast.error(r.error); })}>Turn on</Button>
      </div>
    </div>
  );
}

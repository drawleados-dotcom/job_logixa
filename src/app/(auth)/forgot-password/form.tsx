"use client";
import Link from "next/link";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Mail, Smartphone } from "lucide-react";
import { signInPath } from "@/lib/auth/portal-paths";
import { forgotSchema, setPasswordSchema } from "@/lib/validation/auth";
import { findAccountByPhoneAction, forgotPasswordAction, resetPasswordByPhoneAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { PasswordRules } from "@/components/auth/password-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFirebasePhoneOtp, type FirebaseWebConfig } from "@/components/auth/firebase-phone";

export function ForgotPasswordForm({ firebase, as }: { firebase: FirebaseWebConfig | null; as?: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reset your password</h1>
        <p className="text-sm text-muted-foreground">
          {firebase ? "Get a reset link by email, or a code by SMS to your verified mobile number." : "We'll email you a secure reset link (valid for 1 hour)."}
        </p>
      </div>
      {firebase ? (
        <Tabs defaultValue="email" className="space-y-5">
          <TabsList variant="soft">
            <TabsTrigger value="email"><Mail className="h-4 w-4" /> Email</TabsTrigger>
            <TabsTrigger value="phone"><Smartphone className="h-4 w-4" /> Mobile number</TabsTrigger>
          </TabsList>
          <TabsContent value="email"><EmailReset /></TabsContent>
          <TabsContent value="phone"><PhoneReset config={firebase} /></TabsContent>
        </Tabs>
      ) : (
        <EmailReset />
      )}
      <p className="text-center text-sm"><Link href={signInPath(as)} className="text-primary hover:underline">Back to sign in</Link></p>
    </div>
  );
}

function EmailReset() {
  const [sent, setSent] = React.useState<{ devResetUrl: string | null } | null>(null);
  const { form, onSubmit, pending } = useActionForm(forgotSchema, forgotPasswordAction, { onSuccess: setSent, refresh: false });
  if (sent)
    return (
      <div className="space-y-3 text-sm">
        <p>If an account exists for that email, a reset link is on its way.</p>
        {sent.devResetUrl && <p className="rounded-xl border border-warning/40 bg-warning/10 p-3"><b>Development mode:</b> <a className="text-primary underline" href={sent.devResetUrl}>open the reset link</a></p>}
      </div>
    );
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FInput form={form} name="email" label="Email" type="email" autoComplete="email" />
      <Button type="submit" className="w-full" loading={pending}>Send reset link</Button>
    </form>
  );
}

/** Firebase texts a code; the ID token from entering it lets the server reset that account's password. */
function PhoneReset({ config }: { config: FirebaseWebConfig }) {
  const router = useRouter();
  const otp = useFirebasePhoneOtp(config);
  const [number, setNumber] = React.useState("");
  const [code, setCode] = React.useState("");
  const [verified, setVerified] = React.useState<{ idToken: string; email: string } | null>(null);
  const [pending, start] = React.useTransition();
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    start(async () => {
      try { const to = await otp.send(number); setCode(""); toast.success(`Code sent to ${to}`); } catch (err) { fail(err); }
    });
  };
  const check = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      try {
        const idToken = await otp.confirm(code);
        const r = await findAccountByPhoneAction(idToken);
        if (!r.ok) throw new Error(r.error);
        setVerified({ idToken, email: r.data.email });
      } catch (err) { fail(err); }
    });
  };

  const { form, onSubmit, pending: saving } = useActionForm(
    setPasswordSchema,
    (v) => resetPasswordByPhoneAction(verified!.idToken, v),
    { defaultValues: { password: "", confirm: "" }, onSuccess: (d) => router.push(d.signIn), refresh: false },
  );

  if (verified)
    return (
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <p className="rounded-xl border bg-muted/40 p-3 text-sm">Choose a new password for <b>{verified.email}</b>. You&apos;ll be signed out on every device.</p>
        <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" checkOnBlur />
        <PasswordRules form={form} />
        <FInput form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
        <Button type="submit" className="w-full" loading={saving}>Update password</Button>
      </form>
    );

  return (
    <div className="space-y-4">
      <form onSubmit={send} className="space-y-1.5" noValidate>
        <Label htmlFor="reset-phone">Mobile number</Label>
        <div className="flex gap-2">
          <Input id="reset-phone" value={number} onChange={(e) => { setNumber(e.target.value); if (otp.sentTo) otp.reset(); }} placeholder="97412 35680" inputMode="tel" autoComplete="tel" />
          <Button type="submit" variant="outline" loading={pending && !otp.sentTo} disabled={!number.trim()}>{otp.sentTo ? "Resend" : "Send code"}</Button>
        </div>
        <p className="text-xs text-muted-foreground">The mobile number you verified on your Talentsphere account. Indian numbers can be entered without +91.</p>
      </form>
      {otp.sentTo && (
        <form onSubmit={check} className="space-y-1.5" noValidate>
          <Label htmlFor="reset-code">Code sent to {otp.sentTo}</Label>
          <div className="flex gap-2">
            <Input id="reset-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" autoFocus />
            <Button type="submit" loading={pending} disabled={code.length !== 6}>Verify</Button>
          </div>
        </form>
      )}
      {otp.recaptcha}
    </div>
  );
}

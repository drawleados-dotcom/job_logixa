"use client";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { PROVIDER_BUTTON_CLASS, PROVIDER_NAME, ProviderIcon, type ProviderId } from "@/components/auth/provider-buttons";
import type { ConnectedAccount } from "@/components/auth/provider-popup";
import { cn } from "@/lib/utils";

/** "Google", "Google or LinkedIn", "Google, LinkedIn or GitHub". */
export function providerList(providers: ProviderId[]) {
  const names = providers.map((p) => PROVIDER_NAME[p]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0] ?? "";
}

/**
 * Sign-up starts here when Google, LinkedIn or GitHub sign-in is set up: connect one of those
 * accounts first (in a popup, so the page stays as it is). Its name and email fill the form, and the
 * rest of the form shows only after that. The account is linked when the Logixa account is created.
 */
export function SocialFirst({ providers, onConnect, busy, error }: {
  providers: ProviderId[]; onConnect: (p: ProviderId) => void; busy: ProviderId | null; error: string | null;
}) {
  const one = providers.length === 1 ? PROVIDER_NAME[providers[0]!] : null;
  return (
    <div role="group" aria-labelledby="social-first-title" className={cn("space-y-4 rounded-[1.4rem] border p-5 sm:p-6", error ? "border-destructive/40" : "border-border")}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><ShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0 text-sm">
          <p id="social-first-title" className="font-medium">{one ? `Connect your ${one} account to start` : "Connect an account to start"} <span className="text-destructive" aria-hidden="true">*</span></p>
          <p className="mt-0.5 text-muted-foreground">We&apos;ll fill in your name and email from {one ?? "it"}, so there&apos;s no email code to enter. Then you fill in the rest.</p>
        </div>
      </div>
      <div className="grid gap-2.5">
        {providers.map((p) => (
          <button key={p} type="button" onClick={() => onConnect(p)} disabled={!!busy} aria-describedby={error ? "social-first-error" : undefined}
            className={cn(PROVIDER_BUTTON_CLASS, "w-full disabled:cursor-wait disabled:opacity-70")}>
            {busy === p ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ProviderIcon provider={p} />}
            {busy === p ? `Waiting for ${PROVIDER_NAME[p]}…` : `Continue with ${PROVIDER_NAME[p]}`}
          </button>
        ))}
      </div>
      {error && <p id="social-first-error" role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">{one ?? "It"} opens in a small window. We only read your name and email address.</p>
    </div>
  );
}

/** Shown at the top of the form once an account is connected. */
export function SocialConnected({ account, onChange, busy }: { account: ConnectedAccount; onChange: () => void; busy: boolean }) {
  const provider = account.provider as ProviderId;
  const name = PROVIDER_NAME[provider];
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/[0.05] p-4 text-sm">
      <ProviderIcon provider={provider} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-medium">
          {name} connected <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Done</span>
        </p>
        {account.email && <p className="break-all text-muted-foreground">{account.email}</p>}
        <p className="mt-1 text-xs text-muted-foreground">
          You can sign in with {name} or with your email and password.{" "}
          <button type="button" onClick={onChange} disabled={busy} className="font-medium text-primary hover:underline disabled:opacity-50">Use a different account</button>
        </p>
      </div>
    </div>
  );
}

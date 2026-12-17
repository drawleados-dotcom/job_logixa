"use client";
import { CheckCircle2, Loader2 } from "lucide-react";
import { PROVIDER_NAME, ProviderIcon } from "@/components/auth/provider-buttons";
import type { ConnectedAccount } from "@/components/auth/provider-popup";

/** The first step of every sign-up (student, employer, college): Google opens in a popup and fills in their name and confirmed email. */
export function ConnectGoogle({ onConnect, busy, error }: { onConnect: () => void; busy: boolean; error: string | null }) {
  return (
    <div className="space-y-3">
      <button type="button" onClick={onConnect} disabled={busy} aria-describedby={error ? "google-error" : undefined}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-input bg-card px-4 text-base font-semibold shadow-sm transition-colors hover:border-foreground/25 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70">
        {busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" /> : <ProviderIcon provider="google" />}
        {busy ? "Waiting for Google…" : "Continue with Google"}
      </button>
      {error && <p id="google-error" role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-center text-xs text-muted-foreground">We only read your name and email address. Next, you&apos;ll fill in your details.</p>
    </div>
  );
}

/** Shown at the top of the form once an account is connected. `confirmed`: it also confirmed the email address. */
export function SocialConnected({ account, confirmed, onChange, onRemove, busy }: { account: ConnectedAccount; confirmed: boolean; onChange: () => void; onRemove?: () => void; busy: boolean }) {
  const name = PROVIDER_NAME[account.provider];
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/[0.05] p-4 text-sm">
      <ProviderIcon provider={account.provider} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-medium">
          {name} connected <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Done</span>
        </p>
        {account.email && <p className="break-all text-muted-foreground">{account.email}</p>}
        <p className="mt-1 text-xs text-muted-foreground">
          You can sign in with {name} or with your email and password.{!confirmed && " Confirm your email below with a 6-digit code."}{" "}
          <button type="button" onClick={onChange} disabled={busy} className="font-medium text-primary hover:underline disabled:opacity-50">Use a different {name} account</button>
          {onRemove && <>{" · "}<button type="button" onClick={onRemove} className="font-medium text-primary hover:underline">Sign up without {name}</button></>}
        </p>
      </div>
    </div>
  );
}

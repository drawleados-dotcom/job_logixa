"use client";
import { CheckCircle2, ChevronRight, Loader2, PencilLine } from "lucide-react";
import { PROVIDER_NAME, ProviderIcon, type ProviderId } from "@/components/auth/provider-buttons";
import { isWide, type ConnectedAccount } from "@/components/auth/provider-popup";
import { cn } from "@/lib/utils";

/**
 * The first question of sign-up when social sign-in is set up: continue with one of those accounts, or
 * create the account manually. The provider opens in a popup and fills in the name and email; the
 * account is linked when the Logixa account is created. Creating it manually never asks for one.
 */
export function SignUpChoice({ providers, connected, onProvider, onManual, busy, error }: {
  providers: ProviderId[]; connected?: ProviderId; onProvider: (p: ProviderId) => void; onManual: () => void; busy: ProviderId | null; error: string | null;
}) {
  return (
    <div role="group" aria-labelledby="sign-up-choice" className="space-y-3">
      <p id="sign-up-choice" className="text-sm font-medium">How do you want to create your account?</p>
      <div className={cn("grid gap-3", providers.length > 1 && "grid-cols-2")}>
        {providers.map((p, i) => {
          const wide = isWide(providers, i);
          return (
            <button key={p} type="button" onClick={() => onProvider(p)} disabled={!!busy} aria-describedby={error ? "social-error" : undefined}
              className={cn(CHOICE_CLASS, "gap-3 p-3 sm:p-3.5", wide && providers.length > 1 && "col-span-2", error && "border-destructive/40")}>
              {busy === p ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" /> : <ProviderIcon provider={p} />}
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {busy === p ? (wide ? `Waiting for ${PROVIDER_NAME[p]}…` : "Waiting…") : <><span className={cn(!wide && "sr-only")}>Continue with </span>{PROVIDER_NAME[p]}</>}
              </span>
              {connected === p && <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-teal" aria-label="Connected" />}
            </button>
          );
        })}
      </div>
      {error && <p id="social-error" role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">We only read your name and email address, to fill in the form for you.</p>
      <div className="flex items-center gap-3 py-1 text-xs uppercase tracking-wide text-muted-foreground" role="separator"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <button type="button" onClick={onManual} className={cn(CHOICE_CLASS, "gap-4 p-4")}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"><PencilLine className="h-5 w-5 text-brand-teal" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Create manually</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">Type in your details and confirm your email with a 6-digit code.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </div>
  );
}

const CHOICE_CLASS =
  "flex w-full items-center rounded-2xl border border-input bg-card text-left shadow-sm transition-colors hover:border-foreground/25 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70";

/** Shown at the top of the form once an account is connected. `confirmed`: it also confirmed the email address. */
export function SocialConnected({ account, confirmed, onChange, busy }: { account: ConnectedAccount; confirmed: boolean; onChange: () => void; busy: boolean }) {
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
        </p>
      </div>
    </div>
  );
}

"use client";
import { CheckCircle2, ChevronRight, Loader2, PencilLine } from "lucide-react";
import { ProviderIcon } from "@/components/auth/provider-buttons";
import type { ConnectedAccount } from "@/components/auth/provider-popup";
import { cn } from "@/lib/utils";

/**
 * The first question of sign-up when Google sign-in is set up: continue with Google, or create the
 * account manually. Google opens in a popup and fills in the name and confirmed email; the account
 * is linked when the Logixa account is created. Creating it manually never asks for Google.
 */
export function SignUpChoice({ onGoogle, onManual, busy, error }: { onGoogle: () => void; onManual: () => void; busy: boolean; error: string | null }) {
  return (
    <div role="group" aria-labelledby="sign-up-choice" className="space-y-3">
      <p id="sign-up-choice" className="text-sm font-medium">How do you want to create your account?</p>
      <button type="button" onClick={onGoogle} disabled={busy} aria-describedby={error ? "google-error" : undefined} className={cn(CHOICE_CLASS, error && "border-destructive/40")}>
        <span className={CHOICE_ICON_CLASS}>{busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ProviderIcon provider="google" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{busy ? "Waiting for Google…" : "Continue with Google"}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">We&apos;ll fill in your name and email, so there&apos;s no email code to enter.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {error && <p id="google-error" role="alert" className="text-xs text-destructive">{error}</p>}
      <button type="button" onClick={onManual} className={CHOICE_CLASS}>
        <span className={CHOICE_ICON_CLASS}><PencilLine className="h-5 w-5 text-brand-teal" aria-hidden="true" /></span>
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
  "flex w-full items-center gap-4 rounded-2xl border border-input bg-card p-4 text-left shadow-sm transition-colors hover:border-foreground/25 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70";
const CHOICE_ICON_CLASS = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted";

/** Shown at the top of the form once Google is connected. */
export function GoogleConnected({ account, onChange, busy }: { account: ConnectedAccount; onChange: () => void; busy: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/[0.05] p-4 text-sm">
      <ProviderIcon provider="google" className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-medium">
          Google connected <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Done</span>
        </p>
        {account.email && <p className="break-all text-muted-foreground">{account.email}</p>}
        <p className="mt-1 text-xs text-muted-foreground">
          You can sign in with Google or with your email and password.{" "}
          <button type="button" onClick={onChange} disabled={busy} className="font-medium text-primary hover:underline disabled:opacity-50">Use a different Google account</button>
        </p>
      </div>
    </div>
  );
}

"use client";
import * as React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { PROVIDER_BUTTON_CLASS, ProviderIcon } from "@/components/auth/provider-buttons";
import { useProviderPopup, type ConnectedAccount } from "@/components/auth/provider-popup";
import { cn } from "@/lib/utils";

/**
 * Sign-up step after the email code: connect a Google account (in a popup, so the form stays as
 * typed). The account is linked when the Logixa account is created; it can then sign in with
 * Google or with email and password.
 */
export function GoogleConnect({ href, connected, waitingFor, error, onConnected, onError, buttonRef }: {
  href: string;
  connected: ConnectedAccount | null;
  /** Why it can't be connected yet (the email isn't confirmed), or null when it can. */
  waitingFor: string | null;
  error: string | null;
  onConnected: (a: ConnectedAccount) => void;
  onError: (message: string) => void;
  buttonRef: React.Ref<HTMLButtonElement>;
}) {
  const { open, busy } = useProviderPopup({ onConnected, onError });

  if (connected)
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-brand-teal/25 bg-brand-teal/[0.05] p-4 text-sm">
        <ProviderIcon provider="google" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 font-medium">
            Google connected <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Done</span>
          </p>
          {connected.email && <p className="break-all text-muted-foreground">{connected.email}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            You can sign in with Google or with your email and password.{" "}
            <button type="button" onClick={() => open("google", href)} className="font-medium text-primary hover:underline">Use a different Google account</button>
          </p>
        </div>
      </div>
    );

  return (
    <div role="group" aria-labelledby="google-connect-title" className={cn("space-y-3 rounded-2xl border p-4", error ? "border-destructive/40" : "border-border")}>
      <div className="text-sm">
        <p id="google-connect-title" className="font-medium">Connect your Google account <span className="text-destructive" aria-hidden="true">*</span></p>
        <p className="mt-0.5 text-xs text-muted-foreground">{waitingFor ?? "Required to finish signing up. Google opens in a small window; this form stays as it is."}</p>
      </div>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => open("google", href)}
        disabled={!!waitingFor}
        aria-describedby={error ? "google-connect-error" : undefined}
        className={cn(PROVIDER_BUTTON_CLASS, "w-full disabled:cursor-not-allowed disabled:opacity-50")}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ProviderIcon provider="google" />}
        {busy ? "Waiting for Google…" : "Connect Google"}
      </button>
      {error && <p id="google-connect-error" role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

"use client";
import { CheckCircle2 } from "lucide-react";
import { PROVIDER_NAME, ProviderIcon } from "@/components/auth/provider-buttons";
import type { ConnectedAccount } from "@/components/auth/provider-popup";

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

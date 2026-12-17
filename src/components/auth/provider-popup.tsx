"use client";
import * as React from "react";
import { toast } from "sonner";
import type { PopupMessage } from "@/lib/auth/oauth";
import { cn } from "@/lib/utils";
import { PROVIDER_BUTTON_CLASS, PROVIDER_NAME, ProviderIcon, providerErrorMessage, type ProviderId } from "./provider-buttons";

export type ConnectedAccount = Extract<PopupMessage, { connected: unknown }>["connected"];

/**
 * Social sign-in in a popup window, so the page stays where it is. The popup's last
 * page (the OAuth callback) answers with a PopupMessage: go to a page (signed in), the account is
 * connected (sign-up form), or an error. With popups blocked, it calls `onBlocked`, or falls back to a full-page redirect.
 */
export function useProviderPopup({ onConnected, onError, onBlocked }: { onConnected?: (a: ConnectedAccount) => void; onError?: (message: string) => void; onBlocked?: () => void } = {}) {
  const [busy, setBusy] = React.useState<ProviderId | null>(null);
  const waiting = React.useRef<string | null>(null);
  const popup = React.useRef<Window | null>(null);
  const handlers = React.useRef({ onConnected, onError, onBlocked });
  handlers.current = { onConnected, onError, onBlocked };

  React.useEffect(() => {
    const handle = (d: unknown) => {
      const m = d as (PopupMessage & { source?: string; id?: string }) | null;
      if (!m || m.source !== "logixa-oauth" || !waiting.current || m.id !== waiting.current) return;
      waiting.current = null;
      setBusy(null);
      try { popup.current?.close(); } catch { /* it closes itself too */ }
      popup.current = null;
      if (m.to) window.location.assign(m.to);
      else if (m.connected) handlers.current.onConnected?.(m.connected);
      else if (m.error) {
        const msg = providerErrorMessage(m.error.code, m.error.provider) ?? "Sign-in failed. Please try again.";
        if (handlers.current.onError) handlers.current.onError(msg);
        else toast.error(msg);
      }
    };
    const onMessage = (e: MessageEvent) => { if (e.origin === window.location.origin) handle(e.data); };
    // Back on this page (popup closed or set aside): stop showing "waiting". A late answer still counts.
    const onFocus = () => setBusy(null);
    window.addEventListener("message", onMessage);
    window.addEventListener("focus", onFocus);
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("logixa-oauth");
      channel.onmessage = (e) => handle(e.data);
    } catch { /* old browser: window.opener still works when the provider allows it */ }
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("focus", onFocus);
      channel?.close();
    };
  }, []);

  const open = React.useCallback((provider: ProviderId, href: string) => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    const w = 500, h = 650;
    const left = Math.round(window.screenX + Math.max(0, (window.outerWidth - w) / 2));
    const top = Math.round(window.screenY + Math.max(0, (window.outerHeight - h) / 2.5));
    const win = window.open(`${href}${href.includes("?") ? "&" : "?"}popup=${id}`, "logixa-oauth", `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
    if (!win && handlers.current.onBlocked) return handlers.current.onBlocked();
    if (!win) return void window.location.assign(href); // popups blocked: sign in on this page instead
    waiting.current = id;
    popup.current = win;
    setBusy(provider);
    win.focus();
  }, []);

  return { open, busy };
}

/** Two buttons per row; with an odd number, the first takes a whole row. Only a full-width one has room for "Continue with". */
export const isWide = (providers: ProviderId[], i: number) => i === 0 && providers.length % 2 === 1;
const providerSpan = (providers: ProviderId[], i: number) => (isWide(providers, i) && providers.length > 1 ? "col-span-2" : undefined);

/**
 * "Continue with Google / GitHub / …" buttons (sign-in in a popup) with an "or" divider between them and the email form.
 * `placement` says which side of the form they sit on: "before" (above it) or "after" (under its submit button).
 * `children`: more sign-in buttons under the providers' (the sign-in page's "Login with phone").
 */
export function ProviderButtons({ providers, href, verb = "Continue", placement = "before", children }: {
  providers: ProviderId[]; href: (p: ProviderId) => string; verb?: string; placement?: "before" | "after"; children?: React.ReactNode;
}) {
  if (!providers.length && !children) return null;
  const divider = (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
    </div>
  );
  return (
    <div className="space-y-4">
      {placement === "after" && divider}
      <div className={cn("grid gap-3", providers.length > 1 && "grid-cols-2")}>
        {providers.map((p, i) => (
          <ProviderPopupLink key={p} provider={p} href={href(p)} className={cn(PROVIDER_BUTTON_CLASS, providerSpan(providers, i))}>
            <ProviderIcon provider={p} />
            <span><span className={cn(!isWide(providers, i) && "sr-only")}>{verb} with </span>{PROVIDER_NAME[p]}</span>
          </ProviderPopupLink>
        ))}
      </div>
      {children}
      {placement === "before" && divider}
    </div>
  );
}

/** A "Continue with Google" link that opens the popup (still a plain link without JavaScript). */
export function ProviderPopupLink({ provider, href, className, children }: { provider: ProviderId; href: string; className?: string; children: React.ReactNode }) {
  const { open, busy } = useProviderPopup();
  return (
    <a
      href={href}
      onClick={(e) => { e.preventDefault(); open(provider, href); }}
      aria-busy={busy === provider || undefined}
      className={className}
    >
      {children}
      <span className="sr-only">{busy === provider ? ` (waiting for ${PROVIDER_NAME[provider]} in a popup window)` : ""}</span>
    </a>
  );
}

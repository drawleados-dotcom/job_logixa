"use client";
import * as React from "react";
import { toast } from "sonner";
import type { PopupMessage } from "@/lib/auth/oauth";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PROVIDER_BUTTON_CLASS, PROVIDER_NAME, ProviderIcon, providerErrorMessage, type ProviderId } from "./provider-buttons";
import { GoogleInlineSignIn, type InlineState } from "./google-inline";

export type ConnectedAccount = Extract<PopupMessage, { connected: unknown }>["connected"];

/**
 * Social sign-in in a popup window, so the page stays where it is. The popup's last
 * page (the OAuth callback) answers with a PopupMessage: go to a page (signed in), the account is
 * connected (sign-up form), or an error. With popups blocked, it calls `onBlocked`, or falls back to a full-page redirect.
 *
 * `dialog` (render it) covers the page with a themed panel meanwhile. Google signs in right in it, with
 * Google's own button: the account chooser opens over the page, not in a tab (Google's sign-in pages
 * refuse to be framed, so that button is the only way to stay on the page). Other providers open their
 * window, and the panel brings it back or cancels; browsers in full screen, and phones, open that as a tab.
 */
export function useProviderPopup({ onConnected, onError, onBlocked }: { onConnected?: (a: ConnectedAccount) => void; onError?: (message: string) => void; onBlocked?: () => void } = {}) {
  const [busy, setBusy] = React.useState<ProviderId | null>(null);
  /** Google in this page: the sign-in link it stands for. Null: the provider's own window. */
  const [inline, setInline] = React.useState<string | null>(null);
  const waiting = React.useRef<string | null>(null);
  const popup = React.useRef<Window | null>(null);
  const last = React.useRef<{ provider: ProviderId; href: string } | null>(null);
  const handlers = React.useRef({ onConnected, onError, onBlocked });
  handlers.current = { onConnected, onError, onBlocked };

  /** How the sign-in ended. Going to a page keeps the panel up ("Signing you in…") until it opens. */
  const finish = React.useCallback((m: PopupMessage) => {
    waiting.current = null;
    try { popup.current?.close(); } catch { /* it closes itself too */ }
    popup.current = null;
    if (m.to) return void window.location.assign(m.to);
    setBusy(null); // `inline` stays while the panel fades out
    if (m.connected) handlers.current.onConnected?.(m.connected);
    else if (m.error) {
      const msg = providerErrorMessage(m.error.code, m.error.provider) ?? "Sign-in failed. Please try again.";
      if (handlers.current.onError) handlers.current.onError(msg);
      else toast.error(msg);
    }
  }, []);

  React.useEffect(() => {
    const handle = (d: unknown) => {
      const m = d as (PopupMessage & { source?: string; id?: string }) | null;
      if (!m || m.source !== "logixa-oauth" || !waiting.current || m.id !== waiting.current) return;
      finish(m);
    };
    const onMessage = (e: MessageEvent) => { if (e.origin === window.location.origin) handle(e.data); };
    // The panel stays up until the answer comes or the user cancels: whether the window is still open
    // can't be told once the provider's pages cut it off from this one.
    window.addEventListener("message", onMessage);
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("logixa-oauth");
      channel.onmessage = (e) => handle(e.data);
    } catch { /* old browser: window.opener still works when the provider allows it */ }
    return () => {
      window.removeEventListener("message", onMessage);
      channel?.close();
    };
  }, [finish]);

  /** The provider's sign-in in a window of its own (every provider but Google, or Google when asked). */
  const openWindow = React.useCallback((provider: ProviderId, href: string) => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    const w = 500, h = 650;
    const left = Math.round(window.screenX + Math.max(0, (window.outerWidth - w) / 2));
    const top = Math.round(window.screenY + Math.max(0, (window.outerHeight - h) / 2.5));
    try { popup.current?.close(); } catch { /* cut off from this page */ }
    // A name of its own each time: a fixed one would load into a tab left over from an earlier try.
    const win = window.open(`${href}${href.includes("?") ? "&" : "?"}popup=${id}`, `logixa-oauth-${id}`, `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
    if (!win && handlers.current.onBlocked) return handlers.current.onBlocked();
    if (!win) return void window.location.assign(href); // popups blocked: sign in on this page instead
    waiting.current = id;
    popup.current = win;
    last.current = { provider, href };
    setInline(null);
    setBusy(provider);
    win.focus();
  }, []);

  /** Google signs in right here, with its own button in the panel; the others in their window. Connecting from Settings isn't done here. */
  const open = React.useCallback((provider: ProviderId, href: string) => {
    if (provider !== "google" || /[?&]intent=link\b/.test(href)) return openWindow(provider, href);
    last.current = { provider, href };
    setInline(href);
    setBusy(provider);
  }, [openWindow]);

  const cancel = React.useCallback(() => {
    waiting.current = null;
    try { popup.current?.close(); } catch { /* cut off from this page */ }
    popup.current = null;
    setBusy(null); // `inline` stays while the panel fades out
  }, []);

  /** The provider's window: open it (again), as a new sign-in; an earlier one no longer counts. */
  const toWindow = React.useCallback(() => { if (last.current) openWindow(last.current.provider, last.current.href); }, [openWindow]);

  const dialog = <ProviderWaitDialog provider={busy} inline={inline} onCancel={cancel} onWindow={toWindow} onMessage={finish} />;
  return { open, busy, cancel, dialog };
}

/**
 * The themed panel over the page during a provider sign-in. Google (`inline`): Google's own button, which
 * shows the account chooser over the page. Others: waiting for their window, with a way to bring it back.
 */
function ProviderWaitDialog({ provider, inline, onCancel, onWindow, onMessage }: {
  provider: ProviderId | null; inline: string | null; onCancel: () => void; onWindow: () => void; onMessage: (m: PopupMessage) => void;
}) {
  const [shown, setShown] = React.useState<ProviderId>("google");
  const [state, setState] = React.useState<InlineState>("loading");
  React.useEffect(() => {
    if (provider) setShown(provider); // keeps the name while it fades out
    else setState("loading"); // closed: the next try starts afresh, even after Google couldn't load
  }, [provider]);
  const p = provider ?? shown;
  const name = PROVIDER_NAME[p];
  const signUp = !!inline && /[?&]intent=register\b/.test(inline);
  // The ring turns while something is under way: the window is open, or Google's answer is being checked.
  const turning = !inline || state === "loading" || state === "signing";
  return (
    <Dialog open={!!provider} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-sm overflow-hidden p-0 sm:p-0" onInteractOutside={(e) => e.preventDefault()}>
        <div className="flex flex-col items-center bg-gradient-to-r from-primary from-45% via-brand-blue via-80% to-brand-teal px-6 pb-7 pt-9 text-center text-primary-foreground">
          {/* The provider's mark in a white tile, with a ring round it. */}
          <span className="relative flex h-20 w-20 items-center justify-center">
            <span aria-hidden="true" className={cn("absolute inset-0 rounded-full border-[3px] border-white/25", turning && "animate-spin border-t-white [animation-duration:1.2s]")} />
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-lg"><ProviderIcon provider={p} className="h-7 w-7 text-foreground" /></span>
          </span>
          <DialogHeader className="mt-5 items-center space-y-1.5 pr-0">
            <DialogTitle className="text-primary-foreground">{inline && state === "signing" ? (signUp ? "Connecting your account…" : "Signing you in…") : `Continue with ${name}`}</DialogTitle>
            <DialogDescription className="text-primary-foreground/80">
              {!inline ? <>Choose your {name} account in the window that opened. You&apos;ll come straight back here, signed in.</>
                : state === "signing" ? <>One moment, {name} has confirmed it&apos;s you.</>
                : <>Choose your {name} account to {signUp ? "sign up" : "sign in"}. It stays on this page.</>}
            </DialogDescription>
          </DialogHeader>
        </div>
        <div className="grid gap-4 px-6 pb-6">
          {inline ? (
            <>
              <div className={cn(state === "signing" && "pointer-events-none opacity-50")}>
                {state === "unavailable"
                  ? <p className="text-center text-sm text-muted-foreground">{name} sign-in couldn&apos;t load here. Use a {name} window instead.</p>
                  : <GoogleInlineSignIn key={inline} href={inline} onMessage={onMessage} onState={setState} />}
                {state === "loading" && <p className="mt-1 text-center text-xs text-muted-foreground">Loading {name}…</p>}
              </div>
              <DialogFooter className="sm:justify-center">
                <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                <Button type="button" variant={state === "unavailable" ? "default" : "ghost"} onClick={onWindow}><ExternalLink /> Use a {name} window</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <p className="text-center text-xs text-muted-foreground">Can&apos;t see it? It may be behind this window or in another tab.</p>
              <DialogFooter className="sm:justify-center">
                <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                <Button type="button" onClick={onWindow}><ExternalLink /> Reopen window</Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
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
  const { open, busy, dialog } = useProviderPopup();
  return (
    <>
      <a
        href={href}
        onClick={(e) => { e.preventDefault(); open(provider, href); }}
        aria-busy={busy === provider || undefined}
        className={className}
      >
        {children}
        <span className="sr-only">{busy === provider ? ` (waiting for ${PROVIDER_NAME[provider]} in a popup window)` : ""}</span>
      </a>
      {dialog}
    </>
  );
}

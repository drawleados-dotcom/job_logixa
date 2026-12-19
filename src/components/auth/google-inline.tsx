"use client";
import * as React from "react";
import type { PopupMessage } from "@/lib/auth/oauth";

/** The parts of Google Identity Services (accounts.google.com/gsi/client) used here. */
type Gis = {
  initialize: (o: Record<string, unknown> & { client_id: string; callback: (r: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  cancel: () => void;
};
const gis = () => (window as unknown as { google?: { accounts?: { id?: Gis } } }).google?.accounts?.id;

let loading: Promise<Gis> | null = null;
function loadGis(): Promise<Gis> {
  const ready = gis();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    // Failed: forget it, so the next try loads it again.
    const failed = () => { loading = null; s.remove(); reject(new Error("Google sign-in did not load")); };
    s.onload = () => { const g = gis(); if (g) resolve(g); else failed(); };
    s.onerror = failed;
    document.head.appendChild(s);
  });
  return loading;
}

export type InlineState = "loading" | "ready" | "signing" | "unavailable";

/**
 * Google's own "Continue with Google" button, drawn by Google in this page. Choosing an account happens
 * over the page (in Chrome, the browser's own account dialog), not in a tab; the ID token Google hands
 * back goes to /auth/oauth/google/credential, whose answer is passed to `onMessage`.
 * `href`: the sign-in link it stands for, whose intent, type and next it keeps.
 */
export function GoogleInlineSignIn({ href, onMessage, onState }: { href: string; onMessage: (m: PopupMessage) => void; onState: (s: InlineState) => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const handlers = React.useRef({ onMessage, onState });
  handlers.current = { onMessage, onState };

  React.useEffect(() => {
    let live = true;
    const q = new URL(href, window.location.origin).searchParams;
    const params = new URLSearchParams();
    for (const k of ["intent", "type", "next"]) { const v = q.get(k); if (v) params.set(k, v); }
    const signUp = params.get("intent") === "register";
    handlers.current.onState("loading");
    (async () => {
      try {
        // A nonce for this try (kept in a cookie), so a token can't be replayed.
        const res = await fetch(`/auth/oauth/google/credential?${params}`, { cache: "no-store" });
        const { clientId, nonce } = (await res.json()) as { clientId?: string; nonce?: string };
        if (!res.ok || !clientId || !nonce) throw new Error("Google sign-in is not available");
        const id = await loadGis();
        if (!live || !box.current) return;
        id.initialize({
          client_id: clientId,
          nonce,
          context: signUp ? "signup" : "signin",
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          // Chrome shows its own account dialog over the page instead of a window.
          use_fedcm_for_button: true,
          use_fedcm_for_prompt: true,
          callback: async ({ credential }) => {
            if (!credential) return;
            handlers.current.onState("signing");
            try {
              const r = await fetch("/auth/oauth/google/credential", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ credential }) });
              const m = (await r.json()) as PopupMessage;
              handlers.current.onMessage(r.ok && (m.to || m.connected || m.error) ? m : { error: { code: "failed", provider: "google" } });
            } catch {
              handlers.current.onMessage({ error: { code: "failed", provider: "google" } });
            }
          },
        });
        box.current.replaceChildren();
        id.renderButton(box.current, { type: "standard", theme: "outline", size: "large", shape: "pill", text: signUp ? "signup_with" : "continue_with", logo_alignment: "left", width: 280 });
        handlers.current.onState("ready");
      } catch (e) {
        console.error("[google sign-in]", e);
        if (live) handlers.current.onState("unavailable");
      }
    })();
    return () => { live = false; try { gis()?.cancel(); } catch { /* not loaded */ } };
  }, [href]);

  return <div ref={box} className="flex min-h-11 justify-center [color-scheme:light]" />;
}

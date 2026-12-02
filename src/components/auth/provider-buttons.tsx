import { cn } from "@/lib/utils";

export type ProviderId = "google" | "microsoft";
export const PROVIDER_NAME: Record<ProviderId, string> = { google: "Google", microsoft: "Microsoft" };

/** The providers' own marks, as their sign-in branding guidelines ask. */
export function ProviderIcon({ provider, className }: { provider: ProviderId; className?: string }) {
  if (provider === "google")
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 21 21" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

/**
 * "Continue with Google / Microsoft" buttons with an "or" divider between them and the email form.
 * `placement` says which side of the form they sit on: "before" (above it) or "after" (under its submit button).
 * Plain links: the provider sign-in is a full-page redirect.
 */
export function ProviderButtons({ providers, href, verb = "Continue", placement = "before" }: {
  providers: ProviderId[]; href: (p: ProviderId) => string; verb?: string; placement?: "before" | "after";
}) {
  if (!providers.length) return null;
  const divider = (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />{placement === "before" ? "or use your email" : "or"}<span className="h-px flex-1 bg-border" />
    </div>
  );
  return (
    <div className="space-y-4">
      {placement === "after" && divider}
      <div className={cn("grid gap-3", providers.length > 1 && "sm:grid-cols-2")}>
        {providers.map((p) => (
          <a
            key={p}
            href={href(p)}
            className="inline-flex h-10 items-center justify-center gap-2.5 rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ProviderIcon provider={p} />
            {verb} with {PROVIDER_NAME[p]}
          </a>
        ))}
      </div>
      {placement === "before" && divider}
    </div>
  );
}

/** Messages for ?oauth_error= after a provider sign-in. */
export function providerErrorMessage(code: string | undefined, provider: string | undefined): string | null {
  if (!code) return null;
  const name = provider === "google" || provider === "microsoft" ? PROVIDER_NAME[provider] : "that account";
  const messages: Record<string, string> = {
    cancelled: `${name} sign-in was cancelled.`,
    expired: "That sign-in took too long or was opened in another tab. Please try again.",
    failed: `We couldn't sign you in with ${name}. Please try again.`,
    unverified: `An account with this email already exists, and ${name} hasn't confirmed you own the address. Sign in with your password, then connect ${name} in Settings → Sign-in methods.`,
    linked_elsewhere: `That ${name} account is already connected to a different Logixa account.`,
    other_account: `Your Logixa account is connected to a different ${name} account.`,
    suspended: "Your account has been suspended. Contact support.",
    verify_email: "Please verify your email before signing in. Check your inbox for the link.",
  };
  return messages[code] ?? messages.failed!;
}

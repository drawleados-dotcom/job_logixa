import { cn } from "@/lib/utils";

export type ProviderId = "google" | "github" | "linkedin" | "facebook" | "x" | "microsoft";
export const PROVIDER_NAME: Record<ProviderId, string> = { google: "Google", github: "GitHub", linkedin: "LinkedIn", facebook: "Facebook", x: "X (Twitter)", microsoft: "Microsoft" };
export const isProviderId = (v: unknown): v is ProviderId => typeof v === "string" && Object.hasOwn(PROVIDER_NAME, v);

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
  if (provider === "github")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
        <path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-1.95c-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
      </svg>
    );
  if (provider === "linkedin")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
        <rect width="24" height="24" rx="4" fill="#0A66C2" />
        <path fill="#fff" d="M7.1 9.4h2.6v8.3H7.1zM8.4 5.3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.3 9.4h2.5v1.1h.04c.35-.66 1.2-1.36 2.47-1.36 2.64 0 3.13 1.74 3.13 4v4.55h-2.6v-4.04c0-.96-.02-2.2-1.34-2.2-1.35 0-1.55 1.05-1.55 2.13v4.11h-2.6z" />
      </svg>
    );
  if (provider === "facebook")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
        <circle cx="12" cy="12" r="12" fill="#0866FF" />
        <path fill="#fff" d="M16.67 15.47 17.2 12h-3.33V9.75c0-.95.47-1.88 1.96-1.88h1.51V4.92s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.05v8.38a12.1 12.1 0 0 0 3.74 0v-8.38z" />
      </svg>
    );
  if (provider === "x")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-5 w-5 shrink-0 p-px", className)}>
        <path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z" />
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

/** The look of a "Continue with Google" button (outlined, full width in its column). */
export const PROVIDER_BUTTON_CLASS =
  "inline-flex h-10 items-center justify-center gap-2.5 rounded-xl border border-input bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Messages for ?oauth_error= after a provider sign-in. */
export function providerErrorMessage(code: string | undefined, provider: string | undefined): string | null {
  if (!code) return null;
  const name = isProviderId(provider) ? PROVIDER_NAME[provider] : "that account";
  const messages: Record<string, string> = {
    cancelled: `${name} sign-in was cancelled.`,
    expired: "That sign-in took too long or was opened in another tab. Please try again.",
    failed: `We couldn't sign you in with ${name}. Please try again.`,
    unverified: `An account with this email already exists, and ${name} hasn't confirmed you own the address. Sign in with your password, then connect ${name} in Settings → Sign-in methods.`,
    linked_elsewhere: `That ${name} account is already connected to a different Talentsphere account.`,
    other_account: `Your Talentsphere account is connected to a different ${name} account.`,
    suspended: "Your account has been suspended. Contact support.",
    admin_portal: "Administrator accounts sign in with their email and password at /admin.",
    wrong_portal_student: `This ${name} account belongs to a student account. Use Student sign in instead.`,
    wrong_portal_company: `This ${name} account belongs to a corporate account. Use Corporate sign in instead.`,
    wrong_portal_college: `This ${name} account belongs to a college account. Use College sign in instead.`,
    verify_email: "Please verify your email before signing in. Check your inbox for the link.",
  };
  return messages[code] ?? messages.failed!;
}

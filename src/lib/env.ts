function required(name: string, fallback?: string) {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

export const env = {
  get appUrl() { return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  get appSecret() {
    const s = required("APP_SECRET", process.env.NODE_ENV === "test" ? "test-secret-test-secret-test-secret" : undefined);
    if (process.env.NODE_ENV === "production" && s.length < 32) throw new Error("APP_SECRET must be at least 32 characters");
    return s;
  },
  /** One-click login for the seeded demo accounts. Never enable on a deployment holding real data. */
  get demoLoginEnabled() { return process.env.DEMO_LOGIN_ENABLED === "true"; },
  get authProvider() { return (process.env.AUTH_PROVIDER ?? "local") as "local" | "supabase"; },
  get storageProvider() { return (process.env.STORAGE_PROVIDER ?? "local") as "local" | "supabase"; },
  get storageDir() { return process.env.STORAGE_DIR ?? "./storage"; },
  get sessionTtlDays() { return Number(process.env.SESSION_TTL_DAYS ?? 14); },
  get supabaseUrl() { return process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""; },
  get supabaseAnonKey() { return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""; },
  get supabaseServiceKey() { return process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""; },
  get supabaseBucket() { return process.env.SUPABASE_STORAGE_BUCKET ?? "logixa-private"; },
  get smtpHost() { return process.env.SMTP_HOST ?? ""; },
  get emailFrom() { return process.env.EMAIL_FROM ?? "Logixa <no-reply@logixa.local>"; },
  get cronSecret() { return process.env.CRON_SECRET ?? ""; },
  get anthropicApiKey() { return process.env.ANTHROPIC_API_KEY ?? ""; },
  // "Continue with Google / GitHub / …" (local auth). A provider shows only when both values are set.
  get googleClientId() { return process.env.GOOGLE_CLIENT_ID ?? ""; },
  get googleClientSecret() { return process.env.GOOGLE_CLIENT_SECRET ?? ""; },
  get microsoftClientId() { return process.env.MICROSOFT_CLIENT_ID ?? ""; },
  get microsoftClientSecret() { return process.env.MICROSOFT_CLIENT_SECRET ?? ""; },
  /** "common" = work, school and personal Microsoft accounts; or a tenant id to allow one organisation. */
  get microsoftTenant() { return process.env.MICROSOFT_TENANT ?? "common"; },
  get githubClientId() { return process.env.GITHUB_CLIENT_ID ?? ""; },
  get githubClientSecret() { return process.env.GITHUB_CLIENT_SECRET ?? ""; },
  get linkedinClientId() { return process.env.LINKEDIN_CLIENT_ID ?? ""; },
  get linkedinClientSecret() { return process.env.LINKEDIN_CLIENT_SECRET ?? ""; },
  get facebookClientId() { return process.env.FACEBOOK_CLIENT_ID ?? ""; },
  get facebookClientSecret() { return process.env.FACEBOOK_CLIENT_SECRET ?? ""; },
  get xClientId() { return process.env.X_CLIENT_ID ?? ""; },
  get xClientSecret() { return process.env.X_CLIENT_SECRET ?? ""; },
  // Firebase Authentication for SMS codes (lib/firebase/config.ts). On when API key and project id are set.
  get firebaseApiKey() { return process.env.FIREBASE_API_KEY ?? ""; },
  get firebaseProjectId() { return process.env.FIREBASE_PROJECT_ID ?? ""; },
  get firebaseAuthDomain() { return process.env.FIREBASE_AUTH_DOMAIN ?? ""; },
  get firebaseAppId() { return process.env.FIREBASE_APP_ID ?? ""; },
};

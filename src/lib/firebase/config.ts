import "server-only";
import { env } from "../env";

/**
 * Firebase Authentication, used only to send and check SMS codes (mobile number verification and
 * "forgot password" by mobile number). Logixa still owns accounts, passwords and sessions; the
 * browser signs in to Firebase with the code and Logixa checks the resulting ID token on the server.
 *
 * The web config isn't secret (it ships to every browser), so it's read at run time and handed to
 * the client components as props: no rebuild is needed to turn Firebase on.
 */
export type FirebaseWebConfig = { apiKey: string; authDomain: string; projectId: string; appId?: string };

export function firebaseWebConfig(): FirebaseWebConfig | null {
  const { firebaseApiKey: apiKey, firebaseProjectId: projectId } = env;
  if (!apiKey || !projectId) return null;
  return { apiKey, projectId, authDomain: env.firebaseAuthDomain || `${projectId}.firebaseapp.com`, ...(env.firebaseAppId ? { appId: env.firebaseAppId } : {}) };
}

/** Forgot password by mobile number: only with built-in auth (Supabase keeps its own passwords). */
export const firebasePasswordResetConfig = () => (env.authProvider === "local" ? firebaseWebConfig() : null);

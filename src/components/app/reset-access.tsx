import { KeyRound } from "lucide-react";
import { env } from "@/lib/env";
import { resetAccessAction } from "@/server/actions/admin";
import { ActionButton } from "./action-button";

/** Emails the user a new-password link and signs them out everywhere. Passwords live elsewhere with Supabase Auth. */
export function ResetAccessButton({ userId, email }: { userId: string; email: string }) {
  if (env.authProvider !== "local") return null;
  return <ActionButton size="sm" variant="ghost" confirm={{ title: "Reset access?", description: `${email} is signed out everywhere and gets an email with a link to set a new password.`, confirmLabel: "Reset access" }} action={resetAccessAction.bind(null, userId)}><KeyRound /> Reset access</ActionButton>;
}

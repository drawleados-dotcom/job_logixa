import { PASSWORD_HINT } from "@/lib/password-rules";

/** The password rules under a new-password field. The field's own error says which one isn't met. */
export function PasswordRules() {
  return <p className="text-xs text-muted-foreground">{PASSWORD_HINT}</p>;
}

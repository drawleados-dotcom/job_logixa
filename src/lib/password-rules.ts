/** What a new password needs. Checked by `passwordSchema` and listed, ticked off as they type, by `PasswordRules`. */
export const PASSWORD_RULES = [
  { id: "length", label: "8+ characters", message: "Use at least 8 characters", test: (v: string) => v.length >= 8 },
  { id: "letter", label: "One letter", message: "Use at least one letter", test: (v: string) => /[A-Za-z]/.test(v) },
  { id: "number", label: "One number", message: "Use at least one number", test: (v: string) => /[0-9]/.test(v) },
  { id: "special", label: "One special character (@ # ! …)", message: "Use at least one special character, like @ # or !", test: (v: string) => /[^A-Za-z0-9\s]/.test(v) },
] as const;

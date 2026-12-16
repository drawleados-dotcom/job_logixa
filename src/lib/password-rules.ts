/** What a new password needs, checked by `passwordSchema`. PASSWORD_HINT says the same in one line. */
export const PASSWORD_RULES = [
  { message: "Use at least 8 characters", test: (v: string) => v.length >= 8 },
  { message: "Use at least one letter", test: (v: string) => /[A-Za-z]/.test(v) },
  { message: "Use at least one number", test: (v: string) => /[0-9]/.test(v) },
  { message: "Use at least one special character, like @ # or !", test: (v: string) => /[^A-Za-z0-9\s]/.test(v) },
] as const;

export const PASSWORD_HINT = "Use at least 8 characters, with a letter, a number and a special character (@ # ! …).";

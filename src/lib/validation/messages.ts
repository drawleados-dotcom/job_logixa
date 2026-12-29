import { z } from "zod";

/**
 * What a form says when its schema gives no message of its own. Zod's own wording ("String must contain at least
 * 1 character(s)") is for developers. Imported for its effect by the forms (components/app/form.tsx) and by the
 * server actions (lib/action.ts), the two places these messages come from.
 */
const count = (n: number | bigint, word: string) => `${n} ${word}${Number(n) === 1 ? "" : "s"}`;

function message(issue: z.ZodIssueOptionalMessage): string | null {
  switch (issue.code) {
    case "invalid_type":
      if (issue.received === "undefined" || issue.received === "null") return "Fill in this field";
      if (issue.expected === "integer") return "Enter a whole number";
      return issue.expected === "number" ? "Enter a number" : issue.expected === "date" ? "Enter a valid date" : "Check this field";
    case "too_small":
      if (issue.type === "string") return Number(issue.minimum) <= 1 ? "Fill in this field" : `Enter at least ${count(issue.minimum, "character")}`;
      if (issue.type === "array" || issue.type === "set") return `Choose at least ${issue.minimum}`;
      return issue.type === "number" || issue.type === "bigint" ? (issue.inclusive ? `Enter ${issue.minimum} or more` : `Enter more than ${issue.minimum}`) : "Choose a later date";
    case "too_big":
      if (issue.type === "string") return `Use ${count(issue.maximum, "character")} or fewer`;
      if (issue.type === "array" || issue.type === "set") return `Choose ${issue.maximum} or fewer`;
      return issue.type === "number" || issue.type === "bigint" ? (issue.inclusive ? `Enter ${issue.maximum} or less` : `Enter less than ${issue.maximum}`) : "Choose an earlier date";
    case "invalid_string":
      return issue.validation === "email" ? "Enter a valid email address" : issue.validation === "url" ? "Enter a valid link (https://…)" : "Check this field";
    case "invalid_enum_value": case "invalid_literal": case "invalid_union_discriminator": return "Choose an option";
    case "invalid_date": return "Enter a valid date";
    case "invalid_union": return "Check this field";
    default: return null;
  }
}

z.setErrorMap((issue, ctx) => ({ message: message(issue) ?? ctx.defaultError }));

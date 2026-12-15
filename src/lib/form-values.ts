/**
 * A validated form with its emptied fields as "". Validation turns an emptied date, number or link
 * into undefined, and a server action never receives an undefined field, so the server couldn't tell
 * "cleared" from "not on this form" and kept the old value.
 */
export const withCleared = (values: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === undefined ? "" : v]));

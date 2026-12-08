import { z } from "zod";

export const requisitionSettingsSchema = z.object({
  prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, "Use 1–6 letters or digits"),
  year: z.coerce.number().int().min(2000).max(2100),
});
export type RequisitionSettingsInput = z.input<typeof requisitionSettingsSchema>;

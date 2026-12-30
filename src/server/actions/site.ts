"use server";
import { run } from "@/lib/action";
import { requestMeta } from "@/lib/auth/current";
import { submitContactMessage } from "@/lib/services/platform";
import { contactFormSchema, type ContactFormInput } from "@/lib/validation/site";

export async function contactAction(values: ContactFormInput) {
  return run(async () => { await submitContactMessage(contactFormSchema.parse(values), (await requestMeta()).ip); return true; }, "Message sent");
}

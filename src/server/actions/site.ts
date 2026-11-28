"use server";
import { run } from "@/lib/action";
import { requestMeta } from "@/lib/auth/current";
import { submitContactMessage } from "@/lib/services/platform";
import type { ContactInput } from "@/lib/validation/site";

export async function contactAction(values: ContactInput) {
  return run(async () => { await submitContactMessage(values, (await requestMeta()).ip); return true; }, "Message sent");
}

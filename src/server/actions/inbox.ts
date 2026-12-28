"use server";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import { sendMessage } from "@/lib/services/inbox";

/** Sends an inbox message (students and recruiters): FormData with `body` and `files`. */
export async function sendMessageAction(applicationId: string, fd: FormData) {
  return run(async () => {
    const actor = await getActor();
    const files = fd.getAll("files").filter((f): f is File => typeof f !== "string");
    await sendMessage(actor, applicationId, String(fd.get("body") ?? ""), files);
    revalidatePath(actor?.role === "STUDENT" ? "/student/applications" : "/company/inbox", "layout");
    return true;
  });
}

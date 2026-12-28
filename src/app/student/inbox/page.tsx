import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";

/** Conversations are on each application's page; this address stays for older links. */
export default async function InboxPage() {
  await requirePortal("STUDENT");
  redirect("/student/applications");
}

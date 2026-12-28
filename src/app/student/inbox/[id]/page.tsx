import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";

/** Links in notifications and emails sent before conversations moved to the application's page. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePortal("STUDENT");
  redirect(`/student/applications/${(await params).id}#messages`);
}

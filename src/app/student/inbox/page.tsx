import { getActor } from "@/lib/auth/current";
import { listInbox } from "@/lib/services/inbox";
import { InboxView } from "@/components/app/inbox";

export default async function InboxPage() {
  const threads = await listInbox(await getActor());
  return <InboxView portal="student" threads={threads} />;
}

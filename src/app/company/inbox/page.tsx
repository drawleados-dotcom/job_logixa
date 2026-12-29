import { requirePortal } from "@/lib/auth/current";
import { listInbox } from "@/lib/services/inbox";
import { InboxView } from "@/components/app/inbox";

export const metadata = { title: "Inbox" };

export default async function InboxPage() {
  const threads = await listInbox(await requirePortal("COMPANY"));
  return <InboxView portal="company" threads={threads} />;
}

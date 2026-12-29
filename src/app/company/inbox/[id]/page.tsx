import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { getThread, listInbox } from "@/lib/services/inbox";
import { NotFoundError } from "@/lib/errors";
import { InboxView } from "@/components/app/inbox";

export const metadata = { title: "Inbox" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COMPANY");
  let open;
  try { open = await getThread(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  // Listed after opening, so this conversation no longer shows as unread.
  const threads = await listInbox(actor);
  return <InboxView portal="company" threads={threads} open={open} />;
}

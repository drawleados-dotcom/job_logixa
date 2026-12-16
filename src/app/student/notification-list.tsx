"use client";
import { useRouter } from "next/navigation";
import { markNotificationsReadAction } from "@/server/actions/common";
import { cn, timeAgo } from "@/lib/utils";

type Item = { id: string; title: string; body: string | null; link: string | null; readAt: Date | null; createdAt: Date };

/** The latest notifications on the dashboard. Opening one marks it read, as in the bell menu. */
export function NotificationList({ items }: { items: Item[] }) {
  const router = useRouter();
  return (
    <ul className="space-y-1">
      {items.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            className="flex w-full items-start gap-2.5 rounded-2xl p-2 text-left transition-colors hover:bg-muted"
            onClick={async () => {
              if (!n.readAt) await markNotificationsReadAction([n.id]);
              if (n.link) router.push(n.link);
              else router.refresh();
            }}
          >
            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-foreground/15" : "bg-brand-teal")}>{!n.readAt && <span className="sr-only">Unread</span>}</span>
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-sm", !n.readAt && "font-medium")}>{n.title}</span>
              {n.body && <span className="block truncate text-xs text-muted-foreground">{n.body}</span>}
              <span className="block text-[11px] text-muted-foreground" suppressHydrationWarning>{timeAgo(n.createdAt)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

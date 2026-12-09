import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Download, FileText, MessagesSquare } from "lucide-react";
import { assetUrl, privateUrl } from "@/lib/storage";
import type { InboxThread, getThread } from "@/lib/services/inbox";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn, fileSize, formatDate, formatDateTime, timeAgo } from "@/lib/utils";
import { AutoRefresh, InboxComposer, ThreadScroll } from "./inbox-client";

type Portal = "student" | "company";
type Thread = Awaited<ReturnType<typeof getThread>>;

const COPY = {
  student: {
    description: "Status updates and messages from employers about your applications. Reply and send documents here.",
    emptyList: "Apply to a job and its conversation with the employer starts here.",
    pick: "Choose an application to see its status updates and messages.",
    placeholder: "Write to the employer…",
    open: "View application",
    openHref: (t: Thread["thread"]) => `/student/applications/${t.id}`,
  },
  company: {
    description: "Messages with candidates about their applications. Their stage changes show here as status updates.",
    emptyList: "No conversations yet. Open a candidate and choose Message to write to them.",
    pick: "Choose a conversation, or open a candidate and choose Message.",
    placeholder: "Write to the candidate…",
    open: "View candidate",
    openHref: (t: Thread["thread"]) => `/company/candidates/${t.id}`,
  },
} as const;

/**
 * The inbox: conversations on the left, the open one on the right. On small screens the list
 * and the conversation are separate pages (/inbox and /inbox/[id]).
 */
export async function InboxView({ portal, threads, open }: { portal: Portal; threads: InboxThread[]; open?: Thread }) {
  const copy = COPY[portal];
  const unread = threads.filter((t) => t.unread).length;
  return (
    <>
      <div className={cn(open && "hidden lg:block")}>
        <PageHeader title="Inbox" crumb={unread ? `${unread} unread` : undefined} description={copy.description} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
        <ThreadList portal={portal} threads={threads} openId={open?.thread.id} className={cn(open && "hidden lg:flex")} emptyText={copy.emptyList} />
        <section aria-label="Conversation" className={cn("panel flex h-[calc(100dvh-8rem)] min-h-[30rem] flex-col overflow-hidden p-0 lg:h-[calc(100dvh-14rem)]", !open && "hidden lg:flex")}>
          {open ? <Conversation portal={portal} data={open} /> : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/[0.06] text-primary"><MessagesSquare className="h-6 w-6" /></span>
              {copy.pick}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

async function ThreadList({ portal, threads, openId, className, emptyText }: { portal: Portal; threads: InboxThread[]; openId?: string; className?: string; emptyText: string }) {
  const avatars = await Promise.all(threads.map((t) => assetUrl(t.avatarKey)));
  return (
    <nav aria-label="Conversations" className={cn("panel flex max-h-[calc(100dvh-14rem)] min-h-[30rem] flex-col overflow-hidden p-0", className)}>
      {threads.length === 0 ? (
        <p className="m-auto max-w-xs px-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="flex-1 divide-y overflow-y-auto">
          {threads.map((t, i) => {
            const active = t.id === openId;
            return (
              <li key={t.id}>
                <Link
                  href={`/${portal}/inbox/${t.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60", active && "bg-primary/[0.06] hover:bg-primary/[0.08]")}
                >
                  <Avatar name={t.avatarName} src={avatars[i]} className="h-11 w-11 shrink-0 rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>{t.title}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(t.at).replace("about ", "")}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{t.subtitle}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className={cn("line-clamp-1 flex-1 text-xs", t.unread ? "font-medium text-foreground" : "text-muted-foreground")}>{t.preview}</span>
                      {t.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-teal"><span className="sr-only">Unread</span></span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

async function Conversation({ portal, data }: { portal: Portal; data: Thread }) {
  const copy = COPY[portal];
  const t = data.thread;
  const [avatar, items] = await Promise.all([
    assetUrl(t.avatarKey),
    // Documents open through short-lived signed links, made only for someone allowed to see the conversation.
    Promise.all(t.items.map(async (item) => item.kind === "message"
      ? { ...item, files: await Promise.all(item.attachments.map(async (a) => ({ ...a, url: await privateUrl(a.key, a.name) }))) }
      : item)),
  ]);
  return (
    <>
      <AutoRefresh seconds={30} now={data.wasUnread} />
      <header className="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
        <Link href={`/${portal}/inbox`} aria-label="All conversations" className="icon-btn h-9 w-9 shrink-0 lg:hidden"><ArrowLeft className="h-4 w-4" /></Link>
        <Avatar name={t.avatarName} src={avatar} className="h-11 w-11 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-base font-semibold">{t.title}</h2>
          <p className="truncate text-xs text-muted-foreground">{t.subtitle}</p>
        </div>
        <StatusBadge status={t.statusKey} className="hidden sm:inline-flex" />
        <Button asChild size="sm" variant="outline" className="shrink-0"><Link href={copy.openHref(t)}><span className="hidden sm:inline">{copy.open}</span><ArrowUpRight /></Link></Button>
      </header>

      <ThreadScroll count={items.length} className="flex-1 space-y-4 bg-muted/30 px-4 py-5 sm:px-6">
        {items.map((item) => item.kind === "status" ? (
          <div key={item.id} className="flex flex-col items-center gap-1 text-center">
            <span className="rounded-full bg-card px-3 py-1 text-xs shadow-sm ring-1 ring-black/[0.04]">
              <span className="text-muted-foreground">Status: </span><span className="font-medium">{item.label}</span>
              <span className="text-muted-foreground"> · {formatDate(item.at)}</span>
            </span>
            {item.note && <span className="max-w-md text-[11px] text-muted-foreground">{item.note}</span>}
          </div>
        ) : (
          <div key={item.id} className={cn("flex flex-col", item.mine ? "items-end" : "items-start")}>
            <span className="mb-1 px-1 text-[11px] text-muted-foreground">{item.author} · {formatDateTime(item.at)}</span>
            <div className={cn("max-w-[min(36rem,85%)] space-y-2 rounded-3xl px-4 py-2.5 text-sm shadow-sm", item.mine ? "rounded-br-lg bg-primary text-primary-foreground" : "rounded-bl-lg bg-card ring-1 ring-black/[0.04]")}>
              {item.body && <p className="whitespace-pre-line break-words">{item.body}</p>}
              {item.files.length > 0 && (
                <ul className="space-y-1.5">
                  {item.files.map((f) => (
                    <li key={f.key}>
                      <a href={f.url} target="_blank" rel="noopener noreferrer"
                        className={cn("flex items-center gap-2.5 rounded-2xl px-3 py-2 transition-colors", item.mine ? "bg-white/10 hover:bg-white/15" : "bg-muted hover:bg-muted/70")}>
                        <FileText aria-hidden="true" className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><span className={cn("text-[11px]", item.mine ? "text-primary-foreground/70" : "text-muted-foreground")}>{fileSize(f.size)}</span></span>
                        <Download aria-hidden="true" className="h-4 w-4 shrink-0 opacity-70" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </ThreadScroll>

      <InboxComposer applicationId={t.id} placeholder={copy.placeholder} />
    </>
  );
}

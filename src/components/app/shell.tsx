"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, LogOut, Menu, Search, Settings, X } from "lucide-react";
import * as D from "@radix-ui/react-dialog";
import * as P from "@radix-ui/react-popover";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cn, timeAgo } from "@/lib/utils";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ACCOUNT_MENU, NAV, SEARCH_TARGET, type Portal } from "./nav";
import { listNotificationsAction, logoutAction, markNotificationsReadAction } from "@/server/actions/common";
import { Logo, LogoMark } from "@/components/brand/logo";
import { CompletionRing } from "./completion-ring";
import { PageContent, PageProgress, QueryForm, useDestination, useOpenInPage } from "./in-page";

/** Round white buttons in the top bar (notifications). */
const TOP_ICON = "relative h-10 w-10 rounded-full bg-card text-foreground shadow-sm ring-1 ring-black/[0.04] hover:bg-muted [&_svg]:size-[18px]";

const useUi = create<{ collapsed: boolean; toggle: () => void }>()(
  persist((set) => ({ collapsed: false, toggle: () => set((s) => ({ collapsed: !s.collapsed })) }), { name: "logixa-ui" }),
);

/** Counts beside sidebar and account menu items, by link; `label` says what is counted ("unread"). */
type NavBadges = Record<string, { count: number; label: string }>;

type ShellUser = {
  name: string; email: string; avatarUrl?: string | null; orgName?: string; orgStatus?: string; roleLabel: string; superAdmin?: boolean;
  /** Students: profile card at the top of the account menu. */
  profile?: { percent: number; headline: string | null; href: string };
};

/** The navigation item for the current page: only the most specific match (e.g. "Offer Templates", not also "Offers"). */
function useActiveHref(portal: Portal) {
  const pathname = useDestination();
  const root = `/${portal}`;
  const matches = (href: string) => (href === root ? pathname === root : pathname === href || pathname.startsWith(href + "/"));
  return NAV[portal].flatMap((g) => g.items)
    .flatMap((i) => [i.href, ...(i.also ?? [])].map((path) => ({ path, href: i.href })))
    .filter((x) => matches(x.path)).sort((x, y) => y.path.length - x.path.length)[0]?.href;
}

/**
 * Sidebar navigation: groups of pill links; the current page is a white pill with a chevron, and the
 * group it belongs to sits on a slightly lighter tile.
 */
function NavList({ portal, collapsed, onNavigate, superAdmin, badges }: { portal: Portal; collapsed?: boolean; onNavigate?: () => void; superAdmin?: boolean; badges?: NavBadges }) {
  const activeHref = useActiveHref(portal);
  return (
    <nav aria-label="Main" className="flex-1 space-y-2 overflow-y-auto px-1 py-2 scrollbar-none">
      {NAV[portal].map((group, gi) => {
        const items = group.items.filter((item) => !item.superOnly || superAdmin);
        const current = items.some((i) => i.href === activeHref);
        return (
          <div key={gi} className={cn("rounded-[1.6rem] p-1.5 transition-colors", current && !collapsed && "bg-sidebar-foreground/[0.07]")}>
            {group.section && !collapsed && <div className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sidebar-muted">{group.section}</div>}
            {group.section && collapsed && gi > 0 && <div aria-hidden="true" className="mx-auto mb-1.5 h-px w-6 bg-sidebar-foreground/20" />}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = item.href === activeHref;
                const Icon = item.icon;
                const badge = badges?.[item.href];
                const count = badge?.count ?? 0;
                const counted = count ? `${item.label}, ${count} ${badge!.label}` : undefined;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={counted ?? (collapsed ? item.label : undefined)}
                      aria-label={counted}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-full px-3 py-2.5 text-[13.5px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                        active && "bg-white font-medium text-sidebar shadow-sm hover:bg-white hover:text-sidebar",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <span className="relative shrink-0">
                        <Icon className="h-[18px] w-[18px]" />
                        {collapsed && count > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-brand-teal ring-2 ring-sidebar" />}
                      </span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && count > 0 && (
                        <span aria-hidden="true" className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-teal px-1.5 text-[11px] font-semibold text-white">{count > 99 ? "99+" : count}</span>
                      )}
                      {!collapsed && active && <ChevronRight className={cn("-mr-1.5 h-3.5 w-3.5 shrink-0 opacity-80", !count && "ml-auto")} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Brand({ portal, collapsed, sub }: { portal: Portal; collapsed?: boolean; sub?: string }) {
  return (
    <div className={cn("flex h-16 shrink-0 items-center px-3", collapsed && "justify-center px-0")}>
      {collapsed ? (
        <Link href={`/${portal}`} aria-label="Home" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white"><LogoMark className="h-5" /></Link>
      ) : (
        <Logo href={`/${portal}`} sub={sub} tone="dark" className="min-w-0 [&_[data-wordmark]]:text-base [&_span]:truncate" />
      )}
    </div>
  );
}

/** `className` styles the bell button. */
function Notifications({ initialUnread, className }: { initialUnread: number; className?: string }) {
  const router = useRouter();
  const openPage = useOpenInPage();
  const [open, setOpen] = React.useState(false);
  const [data, setData] = React.useState<{ items: any[]; unread: number }>({ items: [], unread: initialUnread });
  const load = React.useCallback(async () => {
    const res = await listNotificationsAction();
    if (res.ok) setData(res.data);
  }, []);
  React.useEffect(() => { setData((d) => ({ ...d, unread: initialUnread })); }, [initialUnread]);
  React.useEffect(() => {
    const t = setInterval(load, 60_000); // light polling keeps the badge fresh
    return () => clearInterval(t);
  }, [load]);
  return (
    <P.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      <P.Trigger asChild>
        <Button variant="ghost" size="icon" className={cn("relative", className)} aria-label="Notifications">
          <Bell />
          {data.unread > 0 && <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-teal px-1 text-[10px] font-semibold text-white ring-2 ring-card">{data.unread > 99 ? "99+" : data.unread}</span>}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content align="end" sideOffset={10} className="z-50 w-[23rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border border-black/5 bg-popover shadow-2xl">
          <div className="flex items-center justify-between px-5 py-4">
            <span className="font-display text-base font-semibold">Notifications</span>
            <button className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-primary hover:bg-secondary disabled:opacity-50" disabled={!data.unread} onClick={async () => { await markNotificationsReadAction(); load(); router.refresh(); }}>Mark all read</button>
          </div>
          <div className="max-h-96 overflow-y-auto border-t">
            {data.items.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : data.items.map((n) => (
              <button
                key={n.id}
                className={cn("block w-full border-b px-5 py-3.5 text-left last:border-0 hover:bg-muted/60", !n.readAt && "bg-brand-teal/[0.04]")}
                onClick={async () => { await markNotificationsReadAction([n.id]); setOpen(false); if (n.link) openPage(n.link, { scroll: true }); else load(); }}
              >
                <div className="flex items-start gap-2.5">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand-teal")} />
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{n.title}</div>
                    {n.body && <div className="line-clamp-2 text-xs text-muted-foreground">{n.body}</div>}
                    <div className="mt-1 text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

function HeaderSearch({ portal }: { portal: Portal }) {
  const search = SEARCH_TARGET[portal];
  if (!search) return null;
  return (
    <QueryForm action={search.href} role="search" className="relative hidden sm:block">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
      <input name="q" aria-label={search.placeholder} placeholder={search.placeholder.replace("…", "")} className="h-10 w-56 rounded-full bg-card pl-11 pr-4 text-sm shadow-sm outline-none ring-1 ring-black/[0.04] transition-[width,box-shadow] placeholder:text-muted-foreground focus:w-72 focus:ring-2 focus:ring-ring/40 xl:w-64 xl:focus:w-80" />
    </QueryForm>
  );
}

/** The account pill (top right): avatar, name and a chevron; opens the account menu. */
function AccountMenu({ portal, user, badges }: { portal: Portal; user: ShellUser; badges?: NavBadges }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-10 items-center gap-2.5 rounded-full bg-card p-1 shadow-sm ring-1 ring-black/[0.04] transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:pr-4">
        <Avatar name={user.name} src={user.avatarUrl} className="h-8 w-8" />
        <div className="hidden max-w-[10rem] text-left md:block">
          <div className="truncate text-sm font-medium leading-tight">{user.name}</div>
          <div className="truncate text-[11px] text-muted-foreground">{user.roleLabel}</div>
        </div>
        <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={user.profile ? "w-80" : "w-60"}>
        {user.profile ? (
          <DropdownMenuItem asChild className="items-center gap-4 p-3">
            <Link href={user.profile.href} aria-label={`${user.name}, profile ${user.profile.percent}% complete. View and update profile`}>
              <CompletionRing percent={user.profile.percent}>
                <Avatar name={user.name} src={user.avatarUrl} className="h-full w-full text-base" />
              </CompletionRing>
              <div className="min-w-0">
                <div className="truncate font-display text-base font-semibold">{user.name}</div>
                <div className="line-clamp-2 text-sm text-muted-foreground">{user.profile.headline || user.roleLabel}</div>
                <div className="mt-1 text-sm font-semibold text-brand-teal">View &amp; update profile</div>
              </div>
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
        )}
        <DropdownMenuSeparator />
        {ACCOUNT_MENU[portal].length > 0 ? (
          ACCOUNT_MENU[portal].map((group, gi) => (
            <React.Fragment key={gi}>
              {group.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild><Link href={href}>
                  <Icon /> {label}
                  {!!badges?.[href]?.count && <span className="ml-auto rounded-full bg-brand-teal px-1.5 text-[11px] font-semibold leading-5 text-white">{badges[href].count > 99 ? "99+" : badges[href].count}<span className="sr-only"> {badges[href].label}</span></span>}
                </Link></DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </React.Fragment>
          ))
        ) : (
          <>
            <DropdownMenuItem asChild><Link href={`/${portal}/settings`}><Settings /> Account settings</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onSelect={() => logoutAction()}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ portal, user, unread, badges, banner, children }: { portal: Portal; user: ShellUser; unread: number; badges?: NavBadges; banner?: React.ReactNode; children: React.ReactNode }) {
  const { collapsed, toggle } = useUi();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const isCollapsed = mounted && collapsed;
  const student = portal === "student";
  const sub = student ? "Student" : user.orgName ?? user.roleLabel;

  // Search (where the portal has one) | notifications | account pill
  const actions = (
    <div className="ml-auto flex min-w-0 items-center gap-2">
      <HeaderSearch portal={portal} />
      <Notifications initialUnread={unread} className={TOP_ICON} />
      <AccountMenu portal={portal} user={user} badges={badges} />
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <PageProgress />
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col bg-sidebar px-3 pb-4 text-sidebar-foreground transition-[width] duration-300 lg:flex", isCollapsed ? "w-[6.25rem]" : student ? "w-[16rem]" : "w-[15rem]")}>
        <Brand portal={portal} collapsed={isCollapsed} sub={sub} />
        {/* Continues the header's bottom border under the logo (the logo's h-16 = the header's h-16). */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-16 h-px bg-sidebar-foreground/15" />
        <NavList portal={portal} collapsed={isCollapsed} superAdmin={user.superAdmin} badges={badges} />
        <button onClick={toggle} className={cn("mx-1 mt-2 flex h-11 items-center gap-2 rounded-full px-4 text-xs font-medium text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground", isCollapsed && "justify-center px-0")}>
          {isCollapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse menu</>}
        </button>
      </aside>

      <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-40 bg-primary/25 backdrop-blur-[2px] lg:hidden" />
          <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[19rem] flex-col rounded-r-3xl bg-sidebar px-3 py-4 shadow-2xl lg:hidden">
            <D.Title className="sr-only">Navigation</D.Title>
            <Brand portal={portal} sub={sub} />
            <D.Close className="icon-btn absolute right-4 top-6 h-9 w-9"><X /><span className="sr-only">Close</span></D.Close>
            <NavList portal={portal} onNavigate={() => setMobileOpen(false)} superAdmin={user.superAdmin} badges={badges} />
          </D.Content>
        </D.Portal>
      </D.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-4 md:px-6">
            <button className={cn(TOP_ICON, "flex shrink-0 items-center justify-center lg:hidden")} onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu /></button>
            <div className="lg:hidden"><Logo href={`/${portal}`} className="hidden sm:flex" /></div>
            {actions}
          </div>
        </header>
        {banner && <div className="mx-auto w-full max-w-[1440px] space-y-2 px-4 pb-2 md:px-6">{banner}</div>}
        <PageContent>{children}</PageContent>
      </div>
    </div>
  );
}

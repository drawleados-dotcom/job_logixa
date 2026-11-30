"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Bookmark, ChevronsLeft, ChevronsRight, LogOut, Menu, Search, Settings, X } from "lucide-react";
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
import { JobSearch, JobSearchTrigger } from "./job-search";

/** Find Jobs filtered to the student's saved jobs. */
const SAVED_JOBS_HREF = `${SEARCH_TARGET.student.href}?saved=1`;

/** Icon buttons on the dark student header. */
const HEADER_ICON = "text-sidebar-foreground hover:bg-white/10 hover:text-white";

const useUi = create<{ collapsed: boolean; toggle: () => void }>()(
  persist((set) => ({ collapsed: false, toggle: () => set((s) => ({ collapsed: !s.collapsed })) }), { name: "logixa-ui" }),
);

type ShellUser = {
  name: string; email: string; avatarUrl?: string | null; orgName?: string; orgStatus?: string; roleLabel: string; superAdmin?: boolean;
  /** Students: profile card at the top of the account menu. */
  profile?: { percent: number; headline: string | null; href: string };
};

/** Avatar inside a ring that fills up with the profile completion percentage. */
function CompletionRing({ percent, children }: { percent: number; children: React.ReactNode }) {
  const size = 72, stroke = 4, r = (size - stroke) / 2, circumference = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {/* Inline size: menu items shrink every svg inside them to icon size. */}
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size }} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-border" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-success"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - p / 100)} />
      </svg>
      <div className="absolute inset-[7px]">{children}</div>
      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-popover px-1.5 text-[11px] font-semibold leading-4 text-success">{p}%</span>
    </div>
  );
}

/** The navigation item for the current page: only the most specific match (e.g. "Offer Templates", not also "Offers"). */
function useActiveHref(portal: Portal) {
  const pathname = usePathname();
  const root = `/${portal}`;
  const matches = (href: string) => (href === root ? pathname === root : pathname === href || pathname.startsWith(href + "/"));
  return NAV[portal].flatMap((g) => g.items).map((i) => i.href).filter(matches).sort((x, y) => y.length - x.length)[0];
}

function NavList({ portal, collapsed, onNavigate, superAdmin }: { portal: Portal; collapsed?: boolean; onNavigate?: () => void; superAdmin?: boolean }) {
  const activeHref = useActiveHref(portal);
  return (
    <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3 scrollbar-thin">
      {NAV[portal].map((group, gi) => (
        <div key={gi}>
          {group.section && !collapsed && <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">{group.section}</div>}
          <ul className="space-y-0.5">
            {group.items.filter((item) => !item.superOnly || superAdmin).map((item) => {
              const active = item.href === activeHref;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                      active && "bg-sidebar-accent font-medium text-white",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * The portal navigation as tabs on the dark header: inside the header bar on wide screens, a row under it
 * on narrow ones (where it scrolls sideways). `className` sets the height and when it shows; icons show only below `lg`.
 */
function HeaderNav({ portal, superAdmin, className }: { portal: Portal; superAdmin?: boolean; className?: string }) {
  const activeHref = useActiveHref(portal);
  const ref = React.useRef<HTMLElement>(null);
  // On a narrow screen, bring the current tab into view.
  React.useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeHref]);
  return (
    <nav ref={ref} aria-label="Main" className={cn("flex items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      {NAV[portal].map((group, gi) => (
        <React.Fragment key={gi}>
          {gi > 0 && <span aria-hidden="true" className="mx-2 my-3 w-px shrink-0 bg-border" />}
          <div role="group" aria-label={group.section} className="flex shrink-0">
            {group.items.filter((item) => !item.superOnly || superAdmin).map((item) => {
              const active = item.href === activeHref;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm transition-colors",
                    active ? "border-white font-medium text-white" : "border-transparent text-sidebar-foreground/75 hover:border-white/30 hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 lg:hidden" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </React.Fragment>
      ))}
    </nav>
  );
}

function Brand({ collapsed, sub }: { collapsed?: boolean; sub?: string }) {
  return (
    <div className="flex h-14 items-center gap-2 border-b border-white/10 px-3">
      {collapsed ? (
        <span className="flex items-center justify-center rounded-lg bg-white px-1 py-1"><LogoMark className="h-5" /></span>
      ) : (
        <Logo href={null} tone="dark" sub={sub} className="min-w-0 [&_span]:truncate" />
      )}
    </div>
  );
}

/** `className` styles the bell button (e.g. for a dark header). */
function Notifications({ initialUnread, className }: { initialUnread: number; className?: string }) {
  const router = useRouter();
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
          {data.unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">{data.unread > 99 ? "99+" : data.unread}</span>}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content align="end" sideOffset={8} className="z-50 w-[22rem] max-w-[calc(100vw-1rem)] rounded-xl border bg-popover shadow-lg">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            <button className="text-xs text-primary hover:underline disabled:opacity-50" disabled={!data.unread} onClick={async () => { await markNotificationsReadAction(); load(); router.refresh(); }}>Mark all read</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {data.items.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : data.items.map((n) => (
              <button
                key={n.id}
                className={cn("block w-full border-b px-4 py-3 text-left last:border-0 hover:bg-muted/50", !n.readAt && "bg-accent/40")}
                onClick={async () => { await markNotificationsReadAction([n.id]); setOpen(false); if (n.link) router.push(n.link); else load(); }}
              >
                <div className="flex items-start gap-2">
                  {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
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
  return (
    <form action={search.href} className="relative hidden max-w-md flex-1 sm:block">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input name="q" placeholder={search.placeholder} className="h-9 w-full rounded-md border border-input bg-muted/40 pl-9 pr-3 text-sm outline-none focus:border-ring focus:bg-background" />
    </form>
  );
}

/** `nameClassName` sets when the name and role show next to the avatar; `tone="dark"` is for a dark header. */
function AccountMenu({ portal, user, nameClassName = "hidden md:block", tone = "light" }: { portal: Portal; user: ShellUser; nameClassName?: string; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn("flex items-center gap-2 rounded-md px-2 py-1", dark ? "text-white hover:bg-white/10" : "hover:bg-muted")}>
        <Avatar name={user.name} src={user.avatarUrl} className={cn("h-8 w-8", dark && "bg-white")} />
        <div className={cn("text-left", nameClassName)}>
          <div className="text-sm font-medium leading-tight">{user.name}</div>
          <div className={cn("text-[11px]", dark ? "text-sidebar-muted" : "text-muted-foreground")}>{user.roleLabel}</div>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={user.profile ? "w-80" : "w-56"}>
        {user.profile ? (
          <DropdownMenuItem asChild className="items-center gap-4 p-3">
            <Link href={user.profile.href} aria-label={`${user.name}, profile ${user.profile.percent}% complete. View and update profile`}>
              <CompletionRing percent={user.profile.percent}>
                <Avatar name={user.name} src={user.avatarUrl} className="h-full w-full text-base" />
              </CompletionRing>
              <div className="min-w-0">
                <div className="truncate text-base font-semibold">{user.name}</div>
                <div className="line-clamp-2 text-sm text-muted-foreground">{user.profile.headline || user.roleLabel}</div>
                <div className="mt-1 text-sm font-semibold text-primary">View &amp; Update Profile</div>
              </div>
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
        )}
        <DropdownMenuSeparator />
        {ACCOUNT_MENU[portal].length > 0 ? (
          ACCOUNT_MENU[portal].map((group, gi) => (
            <React.Fragment key={gi}>
              {group.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem key={href} asChild><Link href={href}><Icon /> {label}</Link></DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </React.Fragment>
          ))
        ) : (
          <DropdownMenuItem asChild><Link href={`/${portal}/settings`}><Settings /> Account settings</Link></DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => logoutAction()}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ portal, user, unread, banner, children }: { portal: Portal; user: ShellUser; unread: number; banner?: React.ReactNode; children: React.ReactNode }) {
  const { collapsed, toggle } = useUi();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const isCollapsed = mounted && collapsed;

  // Students: navigation in the header instead of a sidebar.
  // Logo | page links | search pill | saved jobs, notifications | profile.
  if (portal === "student") {
    return (
      <div className="flex min-h-screen flex-col">
        {/* Brand navy (the sidebar colour of the other portals) so the header stands apart from the page. */}
        <header className="sticky top-0 z-30 bg-sidebar text-sidebar-foreground shadow-md">
          <JobSearch href={SEARCH_TARGET.student.href} className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 md:px-6 lg:gap-6">
            <Logo href={`/${portal}`} tone="dark" className="shrink-0" />
            <HeaderNav portal={portal} superAdmin={user.superAdmin} className="hidden self-stretch lg:flex" />
            <div className="ml-auto flex min-w-0 items-center gap-1">
              <JobSearchTrigger className="mr-1 border-transparent bg-white sm:mr-2 sm:w-56 xl:w-72" />
              <Button asChild variant="ghost" size="icon" aria-label="Saved jobs" title="Saved jobs" className={HEADER_ICON}>
                <Link href={SAVED_JOBS_HREF}><Bookmark /></Link>
              </Button>
              <Notifications initialUnread={unread} className={HEADER_ICON} />
              <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-white/20 sm:block" />
              {/* Name hidden at lg, where the page links take the room. */}
              <AccountMenu portal={portal} user={user} tone="dark" nameClassName="hidden md:block lg:hidden xl:block" />
            </div>
          </JobSearch>
          <HeaderNav portal={portal} superAdmin={user.superAdmin} className="h-11 border-t border-white/10 px-1 md:px-3 lg:hidden" />
        </header>
        {banner}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] lg:flex", isCollapsed ? "w-16" : "w-64")}>
        <Brand collapsed={isCollapsed} sub={user.orgName ?? user.roleLabel} />
        <NavList portal={portal} collapsed={isCollapsed} superAdmin={user.superAdmin} />
        <button onClick={toggle} className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-xs text-sidebar-muted hover:text-white">
          {isCollapsed ? <ChevronsRight className="mx-auto h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      </aside>

      <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
          <D.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-sidebar lg:hidden">
            <D.Title className="sr-only">Navigation</D.Title>
            <Brand sub={user.orgName ?? user.roleLabel} />
            <D.Close className="absolute right-3 top-4 text-white/70"><X className="h-5 w-5" /></D.Close>
            <NavList portal={portal} onNavigate={() => setMobileOpen(false)} superAdmin={user.superAdmin} />
          </D.Content>
        </D.Portal>
      </D.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu /></Button>
          <HeaderSearch portal={portal} />
          <div className="ml-auto flex items-center gap-1">
            <Notifications initialUnread={unread} />
            <AccountMenu portal={portal} user={user} />
          </div>
        </header>
        {banner}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

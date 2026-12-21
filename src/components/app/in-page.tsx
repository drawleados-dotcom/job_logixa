"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { create } from "zustand";
import { cn } from "@/lib/utils";

/**
 * Updates inside the portal without reloading the page: the menu and top bar stay, the content on
 * screen is dimmed, and a thin line runs along the top until the new content takes its place.
 */
type State = { busy: boolean; /** The page a clicked link leads to, so the menu can mark it at once. */ to: string | null; start: (to?: string) => void; done: () => void };
const useProgress = create<State>()((set) => ({
  busy: false, to: null,
  start: (to) => set({ busy: true, to: to ?? null }),
  done: () => set({ busy: false, to: null }),
}));

/** The current page's path, or the one just clicked while it is on its way. */
export function useDestination() {
  const pathname = usePathname();
  return useProgress((s) => s.to) ?? pathname;
}

/** The line along the top. It also notices every click on a link that Next.js opens inside the page. */
export function PageProgress() {
  const { busy, start, done } = useProgress();
  const pathname = usePathname(), search = useSearchParams().toString();
  React.useEffect(done, [pathname, search, done]);
  React.useEffect(() => {
    // On window, so it runs after the link's own handler: a link Next.js takes over has its default prevented.
    const click = (e: MouseEvent) => {
      const a = e.defaultPrevented && e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement) || (e.target as Element).closest("a button")) return;
      const to = new URL(a.href, location.href);
      if (to.origin === location.origin && to.pathname + to.search !== location.pathname + location.search) start(to.pathname);
    };
    window.addEventListener("click", click);
    return () => window.removeEventListener("click", click);
  }, [start]);
  React.useEffect(() => {
    if (!busy) return;
    const t = setTimeout(done, 15_000); // a link that leads back to this page never changes the address
    return () => clearTimeout(t);
  }, [busy, done]);
  if (!busy) return null;
  return (
    <div role="progressbar" aria-label="Loading" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden">
      <div className="animate-page-progress h-full w-2/5 rounded-full bg-brand-teal" />
    </div>
  );
}

/**
 * Holds the page inside <main>. Without a component in between, React sometimes redraws the whole page as
 * it opens: when the page's data comes in just after React starts, React waits on <main> itself and then
 * no longer finds its place in the HTML (error 418).
 */
const Page = ({ children }: { children: React.ReactNode }) => <>{children}</>;

/** The page's content, dimmed when what comes next takes more than a moment. */
export function PageContent({ children }: { children: React.ReactNode }) {
  const busy = useProgress((s) => s.busy);
  return <main id="main" aria-busy={busy} className={cn("mx-auto w-full max-w-[1440px] flex-1 px-4 pb-12 pt-3 transition-opacity md:px-6", busy && "opacity-60 delay-150")}><Page>{children}</Page></main>;
}

/** Opens an address inside the page. The view stays where it is, unless `scroll`. */
export function useOpenInPage() {
  const router = useRouter();
  const [pending, begin] = React.useTransition();
  const { start, done } = useProgress();
  React.useEffect(() => {
    if (!pending) return;
    start();
    return done;
  }, [pending, start, done]);
  return React.useCallback((href: string, { scroll = false, replace = false }: { scroll?: boolean; replace?: boolean } = {}) =>
    begin(() => (replace ? router.replace : router.push)(href, { scroll })), [router]);
}

/**
 * A form whose fields go into the address (?status=…), for the server to read: filters and searches.
 * A plain GET form does the same but reloads the whole page, so portal pages use this instead.
 */
export function QueryForm({ action, children, ...props }: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit" | "method"> & { action?: string }) {
  const pathname = usePathname(), search = useSearchParams().toString();
  const open = useOpenInPage();
  const form = React.useRef<HTMLFormElement>(null), sent = React.useRef(false);
  const [resets, setResets] = React.useState(0);
  React.useEffect(() => {
    // The fields are new after each search (see `key`), so give keyboard users their place back.
    if (sent.current && document.activeElement === document.body) form.current?.querySelector<HTMLElement>("[type=submit]")?.focus({ preventScroll: true });
    sent.current = false;
  }, [search]);
  return (
    // New fields whenever the address changes, so they always show the filters that are on, and on a reset,
    // because the dropdowns keep their own choice.
    <form key={`${search}#${resets}`} ref={form} action={action} {...props} onReset={() => setResets((n) => n + 1)} onSubmit={(e) => {
      e.preventDefault();
      const q = new URLSearchParams();
      for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string") q.append(k, v);
      sent.current = true;
      open(`${(action ?? pathname).split("?")[0]}?${q}`);
    }}>{children}</form>
  );
}

/** Clears the filters of the QueryForm around it, also ones picked but not applied yet. */
export function ResetLink({ href, ...props }: { href: string; className?: string; children: React.ReactNode }) {
  return <Link href={href} scroll={false} onClick={(e) => e.currentTarget.closest("form")?.reset()} {...props} />;
}

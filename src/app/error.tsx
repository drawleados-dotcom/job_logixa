"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageLoading } from "@/components/app/page-loading";

const KEY = "logixa:retried", AGAIN_AFTER = 30_000;
/** True once per page in half a minute: a page that keeps failing isn't loaded over and over. Kept in the tab, as a retry can reload it. */
function mayRetry(path: string) {
  try {
    const last = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { path: string; at: number } | null;
    if (last?.path === path && Date.now() - last.at < AGAIN_AFTER) return false;
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
    return true;
  } catch { return false; } // no storage in this browser
}

/**
 * The error page of the website and of each portal (their error.tsx, which keeps the menu). A short
 * interruption (a release, the connection) fixes itself: the page is asked for once more before anything
 * is said. Then a friendly message, a retry, and the error reference for support.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter(), path = usePathname();
  const [pending, start] = React.useTransition();
  const [failed, setFailed] = React.useState(false);
  // reset() alone would draw the same failed answer again: the page has to be asked for anew.
  const retry = React.useCallback(() => {
    if (error.name === "ChunkLoadError") return window.location.reload(); // files of the release before this one
    start(() => { router.refresh(); reset(); });
  }, [error, reset, router]);
  React.useEffect(() => {
    console.error(error);
    if (!mayRetry(path)) return setFailed(true);
    const t = setTimeout(() => { retry(); setFailed(true); }, 800);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each error
  }, [error]);

  if (!failed || pending) return <PageLoading />;
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
      <div className="rounded-full bg-destructive/10 p-3"><AlertTriangle className="h-6 w-6 text-destructive" /></div>
      <div>
        <h1 className="text-xl font-semibold">This page didn&apos;t load</h1>
        <p className="mt-1 text-sm text-muted-foreground">Please try again. If it keeps happening, contact support{error.digest ? <> and quote reference <code className="rounded bg-muted px-1">{error.digest}</code></> : null}.</p>
      </div>
      <div className="flex gap-2"><Button onClick={retry}>Try again</Button><Button asChild variant="outline"><Link href="/">Go home</Link></Button></div>
    </div>
  );
}

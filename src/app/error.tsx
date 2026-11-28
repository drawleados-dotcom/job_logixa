"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** App-wide error boundary: a friendly message, a retry, and the error reference for support. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
      <div className="rounded-full bg-destructive/10 p-3"><AlertTriangle className="h-6 w-6 text-destructive" /></div>
      <div>
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-1 text-sm text-muted-foreground">Please try again. If it keeps happening, contact support{error.digest ? <> and quote reference <code className="rounded bg-muted px-1">{error.digest}</code></> : null}.</p>
      </div>
      <div className="flex gap-2"><Button onClick={reset}>Try again</Button><Button asChild variant="outline"><Link href="/">Go home</Link></Button></div>
    </div>
  );
}

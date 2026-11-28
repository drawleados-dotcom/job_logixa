import Link from "next/link";
import type { Metadata } from "next";
import { env } from "@/lib/env";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";
import { DemoAccountGrid } from "@/components/app/demo-login";

export const metadata: Metadata = { title: "Demo access" };
export const dynamic = "force-dynamic";

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">J</span> JOB OS</Link>
          <Link href="/login" className="text-sm text-primary hover:underline">Regular sign in</Link>
        </div>
      </header>
      <main className="container py-10">
        <h1 className="text-3xl font-bold">Demo access</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Every account below is pre-loaded with realistic data. Click a card to sign in instantly, or sign in normally with the email and the password <code className="rounded bg-muted px-1">{DEMO_PASSWORD}</code>. Switch accounts any time by returning to this page.</p>
        {env.demoLoginEnabled ? (
          <div className="mt-8"><DemoAccountGrid accounts={DEMO_ACCOUNTS} password={DEMO_PASSWORD} /></div>
        ) : (
          <div className="mt-8 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">One-click demo login is disabled on this deployment. Set <code>DEMO_LOGIN_ENABLED=true</code> (only on demo environments) or sign in at <Link href="/login" className="text-primary underline">/login</Link> with the credentials above.</div>
        )}
      </main>
    </div>
  );
}

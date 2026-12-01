"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, GraduationCap, School, ShieldCheck, LogIn, Loader2 } from "lucide-react";
import { demoLoginAction } from "@/server/actions/auth";
import { cn } from "@/lib/utils";
import type { DemoAccount } from "@/lib/demo";
import { withBase } from "@/lib/base-path";

const ICON = { Student: GraduationCap, Company: Building2, College: School, Admin: ShieldCheck } as const;

function useDemoLogin(next?: string) {
  const router = useRouter();
  const [pending, setPending] = React.useState<string | null>(null);
  const login = async (email: string) => {
    setPending(email);
    const r = await demoLoginAction(email, next);
    if (r.ok) { router.push(r.data.redirectTo); router.refresh(); }
    else { toast.error(r.error); setPending(null); }
  };
  return { pending, login };
}

/** Full grid of demo accounts with one-click login (used on /demo). */
export function DemoAccountGrid({ accounts, password }: { accounts: DemoAccount[]; password: string }) {
  const { pending, login } = useDemoLogin();
  const groups = ["Student", "Company", "College", "Admin"] as const;
  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const Icon = ICON[g];
        return (
          <section key={g}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Icon className="h-5 w-5 text-primary" /> {g} portal</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accounts.filter((a) => a.group === g).map((a) => (
                <div key={a.email} className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-sm">
                  <div>
                    <div className="font-semibold">{a.name}</div>
                    {a.org && <div className="text-xs text-muted-foreground">{a.org}</div>}
                    <p className="mt-2 text-sm text-muted-foreground">{a.story}</p>
                    <div className="mt-3 rounded-md bg-muted/60 px-2 py-1.5 font-mono text-xs">
                      <div>{a.email}</div><div>{password}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => login(a.email)}
                    disabled={!!pending}
                    className="mt-4 inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {pending === a.email ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} One-click login
                  </button>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Login-page panel: a primary one-click button for the chosen portal, plus the other portals. */
export function DemoQuickLogin({ accounts, focus, next }: { accounts: DemoAccount[]; focus?: DemoAccount["group"]; next?: string }) {
  const { pending, login } = useDemoLogin(next);
  const picks = (["Student", "Company", "College", "Admin"] as const).map((g) => accounts.find((a) => a.group === g)!).filter(Boolean);
  const primary = focus ? picks.find((a) => a.group === focus) : undefined;
  const others = picks.filter((a) => a !== primary);
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      {primary ? (
        <>
          <div className="mb-2 text-sm font-semibold">Demo access</div>
          <button onClick={() => login(primary.email)} disabled={!!pending} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {pending === primary.email ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Continue as demo {primary.group.toLowerCase()} ({primary.name})
          </button>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">{primary.email} · password Password123</p>
          <div className="mt-3 text-xs text-muted-foreground">Other demo portals:</div>
        </>
      ) : <div className="mb-3 text-sm font-semibold">Try the demo — one click, no password</div>}
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(primary ? others : picks).map((a) => {
          const Icon = ICON[a.group];
          return (
            <button key={a.email} onClick={() => login(a.email)} disabled={!!pending}
              className={cn("flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-left text-sm hover:border-primary disabled:opacity-50")}>
              {pending === a.email ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4 text-primary" />}
              <span><span className="block font-medium">{a.group}</span><span className="block text-[11px] text-muted-foreground">{a.name}</span></span>
            </button>
          );
        })}
      </div>
      <a href={withBase("/demo")} className="mt-3 block text-center text-xs text-primary hover:underline">See all {accounts.length} demo accounts →</a>
    </div>
  );
}

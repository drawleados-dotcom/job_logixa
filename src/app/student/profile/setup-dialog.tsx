"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { FormHost } from "./edit-dialog";

const OPEN_EVENT = "logixa:profile-setup";

export type SetupStep = {
  id: string; label: string; title: string; description: string;
  done: boolean; missing: string[];
  /** "form" saves and moves on by itself; "list" (entries saved one by one) has a Continue button. */
  kind: "form" | "list";
  node: React.ReactNode;
};

/** Opens the popup again from the profile page. */
export function SetupButton({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Button type="button" size="sm" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>{children}</Button>;
}

/**
 * What sign-up didn't ask for, one section at a time in a popup. Opens by itself when a new student
 * arrives from sign-up (/student/profile?setup=1) and covers only the sections still incomplete at that moment.
 */
export function SetupDialog({ steps, percent, auto }: { steps: SetupStep[]; percent: number; auto: boolean }) {
  const incomplete = () => steps.filter((s) => !s.done).map((s) => s.id);
  // Fixed when the popup opens, so steps don't disappear as they are completed.
  const [ids, setIds] = React.useState<string[]>(incomplete);
  const [at, setAt] = React.useState(0);
  const [open, setOpen] = React.useState(auto && ids.length > 0);
  const body = React.useRef<HTMLDivElement>(null);

  const start = React.useRef(() => {});
  start.current = () => { setIds(incomplete()); setAt(0); setOpen(true); };
  React.useEffect(() => {
    const onOpen = () => start.current();
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const go = (i: number) => { setAt(i); body.current?.closest("[role=dialog]")?.scrollTo({ top: 0 }); };
  function change(next: boolean) {
    setOpen(next);
    // Closed: reloading the page doesn't open it again. (Not earlier: the page would reload its state on the next save.)
    if (!next && new URLSearchParams(window.location.search).has("setup")) window.history.replaceState(null, "", window.location.pathname);
  }

  const list = ids.map((id) => steps.find((s) => s.id === id)).filter((s): s is SetupStep => !!s);
  const step = list[at];
  return (
    <Dialog open={open} onOpenChange={change}>
      {/* A click beside the popup would lose what's typed, so only the buttons and Esc close it. */}
      <DialogContent wide className="outline-none" onInteractOutside={(e) => e.preventDefault()} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
        {step ? (
          <>
            <DialogHeader>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-teal">Complete your profile · {at + 1} of {list.length}</p>
              <DialogTitle>{step.title}</DialogTitle>
              <DialogDescription>{step.description}</DialogDescription>
            </DialogHeader>
            <ol className="flex flex-wrap gap-2" aria-label="Profile sections to fill in">
              {list.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => go(i)} aria-current={i === at ? "step" : undefined}
                    className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                      i === at ? "bg-primary text-primary-foreground" : s.done ? "bg-brand-teal/10 text-brand-teal hover:bg-brand-teal/15" : "bg-muted text-muted-foreground hover:text-foreground")}>
                    {s.done && <Check className="h-3.5 w-3.5" aria-label="Done:" />}{s.label}
                  </button>
                </li>
              ))}
            </ol>
            <div ref={body} key={step.id} className="min-w-0">
              {step.kind === "list" && step.missing.length > 0 && <p className="mb-3 text-sm"><span className="font-medium">Still to add:</span> <span className="text-muted-foreground">{step.missing.join(", ")}</span></p>}
              <FormHost onSaved={() => go(at + 1)}>{step.node}</FormHost>
            </div>
            <div className="flex items-center justify-between gap-3 border-t pt-4">
              <Button type="button" variant="ghost" size="sm" onClick={() => change(false)}>Finish later</Button>
              <div className="flex gap-2">
                {at > 0 && <Button type="button" variant="outline" size="sm" onClick={() => go(at - 1)}><ArrowLeft /> Back</Button>}
                {step.kind === "list" && step.done
                  ? <Button type="button" size="sm" onClick={() => go(at + 1)}>Continue <ArrowRight /></Button>
                  : <Button type="button" variant="outline" size="sm" onClick={() => go(at + 1)}>Skip this step <ArrowRight /></Button>}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><PartyPopper className="h-7 w-7" /></span>
            <DialogHeader className="items-center pr-0">
              <DialogTitle>{percent === 100 ? "Your profile is complete" : `Your profile is ${percent}% complete`}</DialogTitle>
              <DialogDescription>{percent === 100 ? "Recruiters can now see everything they look for." : "You can fill in the rest on your profile page at any time."}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" onClick={() => change(false)}>View my profile</Button>
              <Button asChild><Link href="/student/jobs">Explore jobs <ArrowRight /></Link></Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

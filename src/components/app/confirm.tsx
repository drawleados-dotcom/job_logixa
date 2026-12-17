"use client";
import * as React from "react";
import { CircleHelp, PenLine, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** A question in the app's own dialog, in place of the browser's grey confirm() and prompt() boxes. */
export type AskOptions = {
  title: string;
  description?: string;
  /** The button that goes ahead. Default "Confirm" ("Save" with an input). */
  confirmLabel?: string;
  /** The button that backs out. Default "Go back". */
  cancelLabel?: string;
  /** Red, for something that deletes, removes or can't be undone. */
  destructive?: boolean;
  /** Asks for a line (or, `multiline`, a paragraph) of text too. `required`: the button waits for some. */
  input?: { label: string; placeholder?: string; defaultValue?: string; required?: boolean; multiline?: boolean; maxLength?: number };
};

type Request = { options: AskOptions; resolve: (text: string | null) => void };
let show: ((r: Request) => void) | null = null;

/**
 * Asks in the themed dialog. Resolves with the text typed ("" without an input) when confirmed, or null
 * when dismissed. Before the dialog host has mounted, falls back to the browser's own boxes.
 */
export function ask(options: AskOptions): Promise<string | null> {
  if (!show) {
    const message = [options.title, options.description].filter(Boolean).join("\n\n");
    if (!options.input) return Promise.resolve(window.confirm(message) ? "" : null);
    return Promise.resolve(window.prompt(`${message}\n\n${options.input.label}`, options.input.defaultValue ?? ""));
  }
  const open = show;
  return new Promise((resolve) => open({ options, resolve }));
}

/** Yes or no, in the themed dialog. A plain sentence such as "Delete this resume?" becomes its title. */
export async function askConfirm(question: string | AskOptions) {
  return (await ask(typeof question === "string" ? fromSentence(question) : question)) !== null;
}

/** "Cancel this interview? The candidate will be notified." → that question as the title, the rest below it. */
export function fromSentence(message: string): AskOptions {
  const i = message.indexOf("?");
  if (i < 0 || i === message.length - 1) return { title: message };
  return { title: message.slice(0, i + 1), description: message.slice(i + 1).trim() };
}

/** Mounted once, in the root layout: shows each question asked with `ask`. */
export function AskDialogHost() {
  const [request, setRequest] = React.useState<Request | null>(null);
  const [text, setText] = React.useState("");
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    show = (r) => {
      setRequest((prev) => { prev?.resolve(null); return r; }); // a new question replaces one left open
      setText(r.options.input?.defaultValue ?? "");
      setOpen(true);
    };
    return () => { show = null; };
  }, []);

  // The question stays in place while the dialog fades out; a promise settles once, so later calls do nothing.
  const finish = (value: string | null) => {
    request?.resolve(value);
    setOpen(false);
  };

  const o = request?.options;
  const input = o?.input;
  const missing = !!input?.required && !text.trim();
  const Icon = o?.destructive ? TriangleAlert : input ? PenLine : CircleHelp;

  return (
    <Dialog open={open && !!o} onOpenChange={(next) => { if (!next) finish(null); }}>
      {o && (
        <DialogContent className="max-w-md" onOpenAutoFocus={(e) => { if (!input) { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>("[data-ask-confirm]")?.focus(); } }}>
          <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); if (!missing) finish(input ? text.trim() : ""); }}>
            <DialogHeader className="flex-row items-start gap-3.5 space-y-0">
              <span aria-hidden="true" className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", o.destructive ? "bg-destructive/10 text-destructive" : "bg-primary/[0.07] text-primary")}><Icon className="h-5 w-5" /></span>
              <div className="min-w-0 space-y-1.5 pt-1">
                <DialogTitle className="text-lg leading-snug">{o.title}</DialogTitle>
                {o.description ? <DialogDescription>{o.description}</DialogDescription> : <DialogDescription className="sr-only">Confirm or go back.</DialogDescription>}
              </div>
            </DialogHeader>
            {input && (
              <div className="grid gap-2">
                <Label htmlFor="ask-input">{input.label}{!input.required && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
                {input.multiline
                  ? <Textarea id="ask-input" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={input.placeholder} maxLength={input.maxLength ?? 1000} rows={3} />
                  : <Input id="ask-input" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={input.placeholder} maxLength={input.maxLength ?? 200} />}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => finish(null)}>{o.cancelLabel ?? "Go back"}</Button>
              <Button type="submit" data-ask-confirm variant={o.destructive ? "destructive" : "default"} disabled={missing}>{o.confirmLabel ?? (input ? "Save" : "Confirm")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

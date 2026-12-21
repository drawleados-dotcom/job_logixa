"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/action";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ask, fromSentence, type AskOptions } from "./confirm";

/** The words on a button, for its confirmation's own button: "Delete" from <Trash2 /> Delete. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Deletes, removes, cancels…: its confirmation is red. */
const RISKY = /^(delete|remove|suspend|cancel|terminate|withdraw|close|unlink|decline|reject|sign out)\b/i;

/**
 * Runs a server action on click, with optional confirmation, toast feedback and refresh. `confirm`: a
 * question ("Delete this resume?") or the dialog's options; with an `input`, the text typed is passed to `action`.
 */
export function ActionButton({
  action, confirm, success, onDone, redirectTo, children, ...props
}: ButtonProps & { action: (text?: string) => Promise<ActionResult<any>>; confirm?: string | AskOptions; success?: string; onDone?: (data: any) => void; redirectTo?: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={async (e) => {
        e.stopPropagation();
        let text: string | undefined;
        if (confirm) {
          const label = textOf(children).trim();
          const o = typeof confirm === "string" ? fromSentence(confirm) : confirm;
          const answer = await ask({
            confirmLabel: label && label.length <= 30 ? label : undefined,
            destructive: props.variant === "destructive" || /text-destructive/.test(props.className ?? "") || RISKY.test(label),
            ...o,
          });
          if (answer === null) return;
          text = answer || undefined;
        }
        start(async () => {
          const res = await (text === undefined ? action() : action(text)); // bound server actions get no extra argument
          if (res.ok) {
            toast.success(res.message ?? res.data?.message ?? success ?? "Done");
            onDone?.(res.data);
            if (redirectTo) router.push(redirectTo);
            else router.refresh();
          } else toast.error(res.error);
        });
      }}
    >
      {children}
    </Button>
  );
}

/** Posts a multipart form (file uploads) to a server action. */
export function UploadForm({ action, children, success = "Uploaded", className, onDone, showError }: { action: (fd: FormData) => Promise<ActionResult<any>>; children: React.ReactNode; success?: string; className?: string; onDone?: () => void; /** Keeps the reason in the form as well, for ones too long to read in the moment a message shows. */ showError?: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState("");
  const ref = React.useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          setError("");
          const res = await action(fd);
          if (res.ok) { toast.success(res.message ?? success); ref.current?.reset(); onDone?.(); router.refresh(); }
          else { if (showError) setError(res.error); toast.error(res.error); }
        });
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {pending && <p className="mt-2 text-xs text-muted-foreground">Uploading…</p>}
      {error && !pending && <p role="alert" className="w-full rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
    </form>
  );
}

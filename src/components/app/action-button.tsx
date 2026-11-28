"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/action";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Runs a server action on click, with optional confirmation, toast feedback and refresh. */
export function ActionButton({
  action, confirm, success, onDone, redirectTo, children, ...props
}: ButtonProps & { action: () => Promise<ActionResult<any>>; confirm?: string; success?: string; onDone?: (data: any) => void; redirectTo?: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={(e) => {
        e.stopPropagation();
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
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
export function UploadForm({ action, children, success = "Uploaded", className, onDone }: { action: (fd: FormData) => Promise<ActionResult<any>>; children: React.ReactNode; success?: string; className?: string; onDone?: () => void }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const ref = React.useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await action(fd);
          if (res.ok) { toast.success(res.message ?? success); ref.current?.reset(); onDone?.(); router.refresh(); }
          else toast.error(res.error);
        });
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {pending && <p className="mt-2 text-xs text-muted-foreground">Uploading…</p>}
    </form>
  );
}

"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

const overlay = "fixed inset-0 z-50 bg-primary/25 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0";

export const DialogContent = React.forwardRef<React.ElementRef<typeof D.Content>, React.ComponentPropsWithoutRef<typeof D.Content> & { wide?: boolean }>(
  ({ className, children, wide, onEscapeKeyDown, ...props }, ref) => (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content
        ref={ref}
        className={cn(
          "fixed left-1/2 top-1/2 z-50 grid max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto rounded-3xl border border-black/5 bg-card p-5 sm:p-7 shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          wide ? "max-w-3xl" : "max-w-lg",
          className,
        )}
        onEscapeKeyDown={(e) => {
          // Escape in an open suggestion list closes the list only, not the dialog with its unsaved changes.
          if ((e.target as HTMLElement | null)?.matches?.('input[role="combobox"][aria-expanded="true"]')) e.preventDefault();
          onEscapeKeyDown?.(e);
        }}
        {...props}
      >
        {children}
        <D.Close className="icon-btn absolute right-5 top-5 h-9 w-9"><X /><span className="sr-only">Close</span></D.Close>
      </D.Content>
    </D.Portal>
  ),
);
DialogContent.displayName = "DialogContent";

export const DialogHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("flex flex-col space-y-1.5 pr-10", className)} {...p} />;
export const DialogFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...p} />;
export const DialogTitle = React.forwardRef<React.ElementRef<typeof D.Title>, React.ComponentPropsWithoutRef<typeof D.Title>>(({ className, ...p }, ref) => (
  <D.Title ref={ref} className={cn("font-display text-xl font-semibold tracking-tight", className)} {...p} />
));
DialogTitle.displayName = "DialogTitle";
export const DialogDescription = React.forwardRef<React.ElementRef<typeof D.Description>, React.ComponentPropsWithoutRef<typeof D.Description>>(({ className, ...p }, ref) => (
  <D.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...p} />
));
DialogDescription.displayName = "DialogDescription";

/** Right-hand drawer built on the same primitive */
export const SheetContent = React.forwardRef<React.ElementRef<typeof D.Content>, React.ComponentPropsWithoutRef<typeof D.Content> & { side?: "right" | "left" }>(
  ({ className, children, side = "right", ...props }, ref) => (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content
        ref={ref}
        className={cn("fixed inset-y-0 z-50 flex h-full w-full flex-col overflow-y-auto bg-card shadow-2xl sm:max-w-md", side === "right" ? "right-0 sm:rounded-l-3xl" : "left-0 sm:rounded-r-3xl", className)}
        {...props}
      >
        {children}
        <D.Close className="icon-btn absolute right-5 top-5 h-9 w-9"><X /><span className="sr-only">Close</span></D.Close>
      </D.Content>
    </D.Portal>
  ),
);
SheetContent.displayName = "SheetContent";

"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useOpenSection } from "@/components/app/open-section";

const Close = React.createContext<() => void>(() => {});
/** Inside an EditDialog: closes it (forms call this after saving). Outside one it does nothing. */
export const useCloseDialog = () => React.useContext(Close);

const Guided = React.createContext(false);
/** Inside the "Complete your profile" popup: forms ask only for what's empty, and the popup has its own way to skip. */
export const useGuided = () => React.useContext(Guided);
/** Hosts a section's form in the "Complete your profile" popup; `onSaved` runs where an EditDialog would close. */
export function FormHost({ onSaved, children }: { onSaved: () => void; children: React.ReactNode }) {
  return <Guided.Provider value={true}><Close.Provider value={onSaved}>{children}</Close.Provider></Guided.Provider>;
}

/**
 * A profile section's "Edit" (pencil) or "Add" button and the dialog with its form.
 * The form mounts each time the dialog opens, so it starts from the saved values.
 */
export function EditDialog({ title, description, add, label, iconOnly, wide, focusDialog, section, className, children }: {
  title: string; description?: string; add?: boolean; label?: string; iconOnly?: boolean; wide?: boolean; className?: string; children: React.ReactNode;
  /** Focus the dialog itself on opening, not its first field (e.g. a search box that opens a list on focus). */
  focusDialog?: boolean;
  /** Opens when the profile strength link for this section is clicked. */
  section?: string;
}) {
  const [open, setOpen] = React.useState(false);
  useOpenSection(section, () => setOpen(true));
  const Icon = add ? Plus : Pencil;
  const text = label ?? (add ? "Add" : "Edit");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {iconOnly ? (
          <Button type="button" variant="outline" size="icon" aria-label={`${text} ${title.toLowerCase()}`} className={cn("text-foreground hover:text-primary", className)}><Icon /></Button>
        ) : (
          <Button type="button" variant="outline" size="sm" className={cn("h-9 font-semibold", className)}><Icon /> {text}</Button>
        )}
      </DialogTrigger>
      <DialogContent wide={wide} className="max-h-[90dvh] overflow-y-auto"
        onOpenAutoFocus={focusDialog ? (e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); } : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <Guided.Provider value={false}><Close.Provider value={() => setOpen(false)}>{open && children}</Close.Provider></Guided.Provider>
      </DialogContent>
    </Dialog>
  );
}

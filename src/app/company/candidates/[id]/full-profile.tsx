"use client";
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The candidate's full profile (contact, marks, education, availability…), shown under their public profile on request. */
export function FullProfile({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <div className="space-y-4">
      <div className="flex justify-center">
        <Button variant={open ? "outline" : "default"} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? "Hide full profile" : "View full profile"}<ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>
      <div id={id} hidden={!open}>{children}</div>
    </div>
  );
}

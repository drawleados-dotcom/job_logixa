"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

/**
 * Pill tabs: a navy bar with the active tab as a white pill marked with a dot
 * (`variant="soft"`: light pills, the active one in brand teal, for tabs inside a panel).
 */
export const Tabs = T.Root;

const Variant = React.createContext<"solid" | "soft">("solid");

export const TabsList = React.forwardRef<React.ElementRef<typeof T.List>, React.ComponentPropsWithoutRef<typeof T.List> & { variant?: "solid" | "soft" }>(
  ({ className, variant = "solid", ...p }, ref) => (
    <Variant.Provider value={variant}>
      <T.List
        ref={ref}
        className={cn(
          "inline-flex max-w-full items-center gap-1 overflow-x-auto scrollbar-none",
          variant === "solid" ? "h-12 rounded-full bg-primary p-1 text-primary-foreground/75" : "gap-2",
          className,
        )}
        {...p}
      />
    </Variant.Provider>
  ),
);
TabsList.displayName = "TabsList";

export const TabsTrigger = React.forwardRef<React.ElementRef<typeof T.Trigger>, React.ComponentPropsWithoutRef<typeof T.Trigger>>(({ className, ...p }, ref) => {
  const variant = React.useContext(Variant);
  return (
    <T.Trigger
      ref={ref}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "before:hidden before:h-1.5 before:w-1.5 before:rounded-full before:bg-current data-[state=active]:before:block",
        variant === "solid"
          ? "h-10 px-4 hover:text-primary-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
          : "h-10 bg-muted px-4 text-foreground/80 hover:bg-secondary data-[state=active]:bg-brand-teal data-[state=active]:text-white",
        className,
      )}
      {...p}
    />
  );
});
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<React.ElementRef<typeof T.Content>, React.ComponentPropsWithoutRef<typeof T.Content>>(({ className, ...p }, ref) => (
  <T.Content ref={ref} className={cn("mt-5 focus-visible:outline-none", className)} {...p} />
));
TabsContent.displayName = "TabsContent";

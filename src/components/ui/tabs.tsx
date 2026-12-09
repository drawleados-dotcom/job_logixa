"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

/**
 * Pill tabs: a navy bar with the active tab as a white pill marked with a dot
 * (`variant="soft"`: light pills, the active one in brand teal, for tabs inside a panel).
 */
export const Tabs = T.Root;

const Variant = React.createContext<"solid" | "soft" | "boxes">("solid");

/**
 * variant "boxes" is the solid pill bar from sm up; on phones the tabs become separate boxes in a grid
 * that always fits, instead of a bar that has to be scrolled sideways to find hidden tabs.
 */
export const TabsList = React.forwardRef<React.ElementRef<typeof T.List>, React.ComponentPropsWithoutRef<typeof T.List> & { variant?: "solid" | "soft" | "boxes" }>(
  ({ className, variant = "solid", ...p }, ref) => (
    <Variant.Provider value={variant}>
      <T.List
        ref={ref}
        className={cn(
          variant === "boxes"
            ? "grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2 sm:inline-flex sm:h-12 sm:max-w-full sm:items-center sm:gap-1 sm:overflow-x-auto sm:rounded-full sm:bg-primary sm:p-1 sm:text-primary-foreground/75 sm:scrollbar-none"
            : "inline-flex max-w-full items-center gap-1 overflow-x-auto scrollbar-none",
          variant === "solid" ? "h-12 rounded-full bg-primary p-1 text-primary-foreground/75" : variant === "soft" ? "gap-2" : "",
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
          : variant === "boxes"
          ? "h-11 min-w-0 rounded-2xl bg-card px-2 text-xs text-foreground shadow-sm ring-1 ring-black/[0.04] max-sm:data-[state=active]:before:hidden data-[state=active]:bg-primary data-[state=active]:text-primary-foreground sm:h-10 sm:rounded-full sm:bg-transparent sm:px-4 sm:text-sm sm:text-inherit sm:shadow-none sm:ring-0 sm:hover:text-primary-foreground sm:data-[state=active]:bg-card sm:data-[state=active]:text-foreground sm:data-[state=active]:shadow-sm"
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

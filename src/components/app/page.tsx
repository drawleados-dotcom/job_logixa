import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Inbox, RotateCcw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/input";
import { QueryForm, ResetLink } from "./in-page";
import { cn, humanize } from "@/lib/utils";
import { STAGE_LABEL, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import type { ApplicationStage } from "@prisma/client";

/**
 * Big page title (with an optional muted "/ crumb" after it), a description and actions on the right.
 * `back` shows a pill link above the title. `tabs` sit on the right, level with the title itself
 * (not the description, which runs on one line below them); below xl they go under it. `bold` sets the title and description in navy.
 */
export function PageHeader({ title, description, actions, tabs, back, crumb, bold, compact }: {
  title: string; description?: React.ReactNode; actions?: React.ReactNode; tabs?: React.ReactNode; back?: { href: string; label: string }; crumb?: string; bold?: boolean;
  /** A smaller title: 30px, 25px on phones (the student portal). */
  compact?: boolean;
}) {
  return (
    <div className={cn("mb-7 flex flex-col gap-4", tabs ? "xl:flex-row xl:items-start xl:justify-between" : "sm:flex-row sm:items-end sm:justify-between")}>
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-card py-1.5 pl-2 pr-3.5 text-xs font-medium text-muted-foreground shadow-sm ring-1 ring-black/[0.04] transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{back.label}</span>
          </Link>
        )}
        <h1 className={cn("break-words font-display text-3xl font-medium tracking-tight md:text-[2.5rem] md:leading-[1.1]", bold && "font-bold text-primary", compact && "text-[25px] md:text-[30px] md:leading-[1.2]")}>
          {title}
          {crumb && <span className="ml-2 align-middle text-base font-normal tracking-normal text-muted-foreground">/ {crumb}</span>}
        </h1>
        {description && <p className={cn("mt-2 max-w-2xl text-sm text-muted-foreground", bold && "font-medium text-primary", tabs && "xl:whitespace-nowrap")}>{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {/* 3rem-high tabs, pulled up to centre on the title's line (2.75rem). */}
      {tabs && <div className="max-w-full self-start max-sm:w-full xl:-mt-0.5 xl:shrink-0">{tabs}</div>}
    </div>
  );
}

/** A small green link that opens what a line is about ("View cases"). */
export const PillLink = ({ className, ...props }: React.ComponentProps<typeof Link>) => (
  <Link className={cn("inline-flex shrink-0 rounded-full bg-success/[0.12] px-4 py-1.5 text-sm font-semibold text-success transition-colors hover:bg-success/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)} {...props} />
);

const TONE = {
  default: "bg-primary/[0.07] text-primary",
  success: "bg-brand-teal/[0.12] text-brand-teal",
  warning: "bg-warning/[0.14] text-warning",
  destructive: "bg-destructive/10 text-destructive",
} as const;

/** A figure on a tile. `pending`: how many of them wait for a decision, beside the figure (red when there are any). */
/** `active`: the list below is filtered to this figure; pass it (true or false) on filter tiles so the page keeps its scroll position. */
/** `wrap`: for narrow tiles; a long label takes two lines instead of being cut off, and the figures in a row stay level. */
/** `compact`: less padding, with the hint on the number's line ("3 applied") instead of under it. */
export function KpiCard({ label, value, pending, hint, icon: Icon, href, tone = "default", compact, active, wrap }: { label: string; value: React.ReactNode; pending?: number; hint?: React.ReactNode; icon?: LucideIcon; href?: string; tone?: keyof typeof TONE; compact?: boolean; active?: boolean; wrap?: boolean }) {
  const body = (
    <Card className={cn("relative h-full transition-shadow", compact ? "px-5 py-4" : "p-5", href && "group hover:shadow-lg", active && "ring-2 ring-primary/40", wrap && "flex flex-col")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", TONE[tone])}><Icon className="h-4 w-4" /></span>}
          <div className={cn("min-w-0 text-sm font-medium text-muted-foreground", !wrap && "sm:truncate")}>{label}</div>
        </div>
        {href && <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />}
      </div>
      <div className={cn("flex flex-wrap items-baseline gap-y-1", compact ? "mt-3 gap-x-2" : "mt-4 gap-x-3", wrap && "mt-auto pt-4")}>
        <span className="font-display text-[2rem] font-medium leading-none tracking-tight tabular-nums">{value}</span>
        {compact && hint && <span className="text-sm text-muted-foreground">{hint}</span>}
        {pending != null && <span className={cn("text-sm font-semibold tabular-nums", pending ? "text-destructive" : "text-muted-foreground")}>{pending} pending</span>}
      </div>
      {!compact && hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
  return href ? <Link href={href} scroll={active === undefined} aria-current={active ? "true" : undefined} className="block h-full rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : body;
}

export function EmptyState({ title, description, action, icon: Icon = Inbox }: { title: string; description?: string; action?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="panel flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="relative mb-4">
        <div className="hatch absolute -inset-2 rounded-full text-brand-teal/25" aria-hidden="true" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-black/5"><Icon className="h-6 w-6 text-primary" /></div>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const STAGE_VARIANT: Partial<Record<string, BadgeProps["variant"]>> = {
  HIRED: "success", SELECTED: "success", OFFER_RELEASED: "success", OFFER_RECEIVED: "success", ACCEPTED: "success", VERIFIED: "success", PUBLISHED: "success", ACTIVE: "success", COMPLETED: "success", APPROVED: "success", ACTIVE_PARTNER: "success", PLACED: "success", RESOLVED: "success", SENT: "default",
  REJECTED: "destructive", WITHDRAWN: "secondary", DECLINED: "destructive", SUSPENDED: "destructive", CANCELLED: "secondary", CLOSED: "secondary", REMOVED: "destructive", TERMINATED: "destructive", INACTIVE: "secondary", FAILED: "destructive", NO_SHOW: "destructive",
  ON_HOLD: "warning", PENDING: "warning", DRAFT: "secondary", PAUSED: "warning", FLAGGED: "warning", PENDING_APPROVAL: "warning", INVITED: "warning", OPEN: "warning", MOU_PENDING: "warning", URGENT: "destructive", HIGH: "warning",
};

export function StatusBadge({ status, label, variant, className }: { status: string; label?: string; variant?: BadgeProps["variant"]; className?: string }) {
  const text = label ?? STAGE_LABEL[status as ApplicationStage] ?? STUDENT_STAGE_LABEL[status as StudentStage] ?? humanize(status);
  return (
    <Badge variant={variant ?? STAGE_VARIANT[status] ?? "default"} className={className}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{text}
    </Badge>
  );
}

/** An application's stage as the student sees it. An assessment waiting for them stands out. */
export function StudentStageBadge({ stage, className }: { stage: StudentStage; className?: string }) {
  return <StatusBadge status={stage} label={STUDENT_STAGE_LABEL[stage]} variant={stage === "ASSESSMENT" ? "warning" : undefined} className={className} />;
}

export function Pagination({ page, pageSize, total, searchParams, basePath }: { page: number; pageSize: number; total: number; searchParams: Record<string, string | string[] | undefined>; basePath: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v && k !== "page") sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  const pill = "icon-btn h-9 w-9";
  return (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-4 text-sm text-muted-foreground sm:px-6">
      <span>{total === 0 ? "No results" : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}</span>
      <div className="flex items-center gap-2">
        <Link aria-label="Previous page" aria-disabled={page <= 1} className={cn(pill, page <= 1 && "pointer-events-none opacity-40")} href={href(page - 1)}><ChevronLeft /></Link>
        <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium tabular-nums text-foreground">{page} / {pages}</span>
        <Link aria-label="Next page" aria-disabled={page >= pages} className={cn(pill, page >= pages && "pointer-events-none opacity-40")} href={href(page + 1)}><ChevronRight /></Link>
      </div>
    </div>
  );
}

/** Writes filters into the URL (server components read them) and updates the page in place. */
export function FilterBar({ children, action, className }: { children: React.ReactNode; action?: string; className?: string }) {
  return (
    // Phones: two fields per row (selects take a whole row on the narrowest ones), buttons on their own row. From sm up: one wrapping row.
    <QueryForm action={action} className={cn("panel mb-5 grid grid-cols-2 items-end gap-3 p-4 sm:flex sm:flex-wrap", className)}>
      {children}
      <div className="col-span-2 flex gap-2">
        <button type="submit" className="h-10 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">Apply</button>
        <ResetLink href={action ?? "?"} className="inline-flex h-10 items-center gap-1.5 rounded-full border bg-card px-4 text-sm hover:bg-muted"><RotateCcw className="h-3.5 w-3.5" />Reset</ResetLink>
      </div>
    </QueryForm>
  );
}

const filterField = "h-10 rounded-full border border-transparent bg-muted px-4 text-sm text-foreground outline-none transition-colors hover:border-border focus:border-ring focus:bg-card";

export function FilterInput({ label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("col-span-2 flex min-w-0 flex-1 flex-col gap-1.5 text-xs font-medium text-muted-foreground sm:min-w-[150px]", className)}>
      <span className="pl-1">{label}</span>
      <input className={cn(filterField, "w-full min-w-0")} {...props} />
    </label>
  );
}
export function FilterSelect({ label, options, className, allLabel = "All", ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted-foreground max-[374px]:col-span-2 sm:min-w-[150px]", className)}>
      <span className="truncate pl-1">{label}</span>
      <NativeSelect className={cn(filterField, "w-full min-w-0 cursor-pointer px-3.5")} {...props}>
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
    </label>
  );
}

export function DL({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2", className)}>
      {items.map(([k, v]) => (
        <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 break-words font-medium">{v ?? "—"}</dd></div>
      ))}
    </dl>
  );
}

export function sp(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
}
export function pageParam(v: string | string[] | undefined) {
  const n = Number(sp(v));
  return n >= 1 ? Math.min(Math.floor(n), 100_000) : 1; // more than the database can skip is an error
}

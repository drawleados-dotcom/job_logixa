import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { cn, humanize } from "@/lib/utils";
import { STAGE_LABEL, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import type { ApplicationStage } from "@prisma/client";
import { withBase } from "@/lib/base-path";

export function PageHeader({ title, description, actions, back }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && <Link href={back.href} className="mb-1 inline-block text-xs text-muted-foreground hover:text-foreground">← {back.label}</Link>}
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function KpiCard({ label, value, hint, icon: Icon, href, tone = "default" }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon; href?: string; tone?: "default" | "success" | "warning" | "destructive" }) {
  const toneCls = { default: "bg-primary/10 text-primary", success: "bg-success/15 text-success", warning: "bg-warning/15 text-warning", destructive: "bg-destructive/10 text-destructive" }[tone];
  const body = (
    <Card className={cn("p-4 transition-shadow", href && "hover:shadow-md")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</div>
          {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
        </div>
        {Icon && <div className={cn("rounded-lg p-2", toneCls)}><Icon className="h-4 w-4" /></div>}
      </div>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function EmptyState({ title, description, action, icon: Icon = Inbox }: { title: string; description?: string; action?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-muted p-3"><Icon className="h-5 w-5 text-muted-foreground" /></div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const STAGE_VARIANT: Partial<Record<string, BadgeProps["variant"]>> = {
  HIRED: "success", SELECTED: "success", OFFER_RELEASED: "success", OFFER_RECEIVED: "success", ACCEPTED: "success", VERIFIED: "success", PUBLISHED: "success", ACTIVE: "success", COMPLETED: "success", APPROVED: "success", ACTIVE_PARTNER: "success", PLACED: "success", RESOLVED: "success", SENT: "default",
  REJECTED: "destructive", WITHDRAWN: "secondary", DECLINED: "destructive", SUSPENDED: "destructive", CANCELLED: "secondary", CLOSED: "secondary", REMOVED: "destructive", TERMINATED: "destructive", INACTIVE: "secondary", FAILED: "destructive", NO_SHOW: "destructive",
  ON_HOLD: "warning", PENDING: "warning", DRAFT: "secondary", PAUSED: "warning", FLAGGED: "warning", PENDING_APPROVAL: "warning", INVITED: "warning", OPEN: "warning", MOU_PENDING: "warning", URGENT: "destructive", HIGH: "warning",
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const text = label ?? STAGE_LABEL[status as ApplicationStage] ?? STUDENT_STAGE_LABEL[status as StudentStage] ?? humanize(status);
  return <Badge variant={STAGE_VARIANT[status] ?? "default"} className={className}>{text}</Badge>;
}

export function Pagination({ page, pageSize, total, searchParams, basePath }: { page: number; pageSize: number; total: number; searchParams: Record<string, string | string[] | undefined>; basePath: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string" && v && k !== "page") sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  return (
    <div className="flex items-center justify-between gap-2 border-t px-3 py-3 text-sm text-muted-foreground">
      <span>{total === 0 ? "No results" : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}</span>
      <div className="flex gap-1">
        <Link aria-disabled={page <= 1} className={cn("rounded-md border px-3 py-1 hover:bg-muted", page <= 1 && "pointer-events-none opacity-40")} href={href(page - 1)}>Prev</Link>
        <span className="px-2 py-1">{page} / {pages}</span>
        <Link aria-disabled={page >= pages} className={cn("rounded-md border px-3 py-1 hover:bg-muted", page >= pages && "pointer-events-none opacity-40")} href={href(page + 1)}>Next</Link>
      </div>
    </div>
  );
}

/** GET form that writes filters into the URL (server components read them). */
export function FilterBar({ children, action, className }: { children: React.ReactNode; action?: string; className?: string }) {
  return (
    <form action={action && withBase(action)} className={cn("mb-4 flex flex-wrap items-end gap-2 rounded-xl border bg-card p-3", className)}>
      {children}
      <button type="submit" className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Apply</button>
      <Link href={action ?? "?"} className="h-9 rounded-md border px-3 py-2 text-sm hover:bg-muted">Reset</Link>
    </form>
  );
}

export function FilterInput({ label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("flex min-w-[140px] flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground", className)}>
      {label}
      <input className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-ring" {...props} />
    </label>
  );
}
export function FilterSelect({ label, options, className, allLabel = "All", ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className={cn("flex min-w-[140px] flex-col gap-1 text-xs font-medium text-muted-foreground", className)}>
      {label}
      <select className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" {...props}>
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function DL({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2", className)}>
      {items.map(([k, v]) => (
        <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words font-medium">{v ?? "—"}</dd></div>
      ))}
    </dl>
  );
}

export function sp(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
}
export function pageParam(v: string | string[] | undefined) {
  const n = Number(sp(v));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

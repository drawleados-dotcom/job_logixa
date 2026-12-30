import Link from "next/link";
import { PageHeader } from "@/components/app/page";
import { cn } from "@/lib/utils";

const PARTS = [
  { title: "Recruitment Health", href: "/company/analytics/health" },
  { title: "Recruitment Analytics", href: "/company/analytics" },
] as const;

/** The title of either part of Analytics, and the tabs that switch between the two. */
export function AnalyticsHeader({ current, actions }: { current: (typeof PARTS)[number]["title"]; actions?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={current} actions={actions}
        description={<>Talentsphere / <Link href="/company" className="hover:text-foreground hover:underline">Employer Portal</Link> / {current}</>} />
      <nav aria-label="Analytics" className="mb-6 flex flex-wrap gap-2">
        {PARTS.map(({ title, href }) => (
          <Link key={href} href={href} scroll={false} aria-current={title === current ? "page" : undefined}
            className={cn("inline-flex h-10 items-center rounded-full px-4 text-sm font-medium", title === current ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted")}>{title}</Link>
        ))}
      </nav>
    </>
  );
}

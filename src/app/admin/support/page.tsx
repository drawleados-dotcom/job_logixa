import Link from "next/link";
import { CheckCircle2, LifeBuoy, TimerOff, TriangleAlert } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { supportOverview } from "@/lib/services/admin-overview";
import { AdminSection, type Row } from "@/components/app/admin-section";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/utils";

const LIST = "/admin/tickets";
export default async function SupportAndDisputes() {
  const s = await supportOverview(await requirePortal("SUPER_ADMIN"));
  const row = (title: string, count: number, what: string, query: string, action: string): Row => ({ title, note: `${count ? plural(count, "open ticket") : "No open tickets"} · ${what}`, href: `${LIST}?${query}`, action });
  return (
    <AdminSection
      title="Support & Disputes" description="Answer students, employers and colleges, and settle disputes between them."
      actions={<Button asChild variant="outline"><Link href="/admin/messages?status=NEW">Website messages{s.messages ? ` (${s.messages})` : ""}</Link></Button>}
      stats={[
        { label: "Open Tickets", value: s.open, icon: LifeBuoy, href: LIST },
        { label: "Urgent", value: s.urgent, icon: TriangleAlert, tone: s.urgent ? "destructive" : "default", href: `${LIST}?priority=URGENT` },
        { label: "Resolved Today", value: s.resolvedToday, icon: CheckCircle2, tone: "success", href: `${LIST}?status=RESOLVED` },
        { label: "SLA Breaches", value: s.breaches, icon: TimerOff, tone: s.breaches ? "destructive" : "default", href: `${LIST}?overdue=1`, hint: `No reply within ${s.slaHours} hours` },
      ]}
      rowsLink={{ href: LIST, label: "All tickets" }}
      rows={[
        row("Student Account Recovery", s.recovery, "identity verification required", "category=ACCOUNT&role=STUDENT", "Assign"),
        row("Employer Job Dispute", s.jobDisputes, "posting status contested", "category=JOB_DISPUTE&role=COMPANY", "Review"),
        row("College Data Correction", s.corrections, "batch import mismatch", "category=DATA_CORRECTION&role=COLLEGE", "Resolve"),
        row("Interview Scheduling Issue", s.interviews, "conflicting calendar invitations", "category=INTERVIEW", "Open"),
      ]}
      insights={[
        { title: "Queues", note: `Student ${s.students} · College ${s.colleges} · Employer ${s.companies}`, href: LIST },
        { title: "Escalations", note: `${s.escalated ? plural(s.escalated, "ticket") : "No tickets"} · owner and deadline`, href: `${LIST}?escalated=1` },
        { title: "Knowledge Base", note: plural(s.faqs, "help article"), href: "/admin/content/library#faqs" },
      ]}
    />
  );
}

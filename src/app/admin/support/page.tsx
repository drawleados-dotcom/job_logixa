import { CheckCircle2, LifeBuoy, TimerOff, TriangleAlert } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { supportOverview } from "@/lib/services/admin-overview";
import { AdminSection, type Row } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

const LIST = "/admin/tickets";
export default async function SupportAndDisputes() {
  const s = await supportOverview(await requirePortal("SUPER_ADMIN"));
  const queue = (title: string, category: string, action: string, what: string): Row => ({ title, note: s.category(category) ? `${plural(s.category(category), "open ticket")} · ${what}` : `No open tickets · ${what}`, href: `${LIST}?category=${category}`, action });
  return (
    <AdminSection
      title="Support & Disputes" description="Answer students, employers and colleges, and settle disputes between them."
      stats={[
        { label: "Open Tickets", value: s.open, icon: LifeBuoy, href: LIST },
        { label: "Urgent", value: s.urgent, icon: TriangleAlert, tone: s.urgent ? "destructive" : "default", href: `${LIST}?priority=URGENT` },
        { label: "Resolved Today", value: s.resolvedToday, icon: CheckCircle2, tone: "success", href: `${LIST}?status=RESOLVED` },
        { label: "SLA Breaches", value: s.breaches, icon: TimerOff, tone: s.breaches ? "destructive" : "default", href: `${LIST}?overdue=1`, hint: `No reply within ${s.slaHours} hours` },
      ]}
      rowsLink={{ href: LIST, label: "All tickets" }}
      rows={[
        queue("Account Recovery", "ACCOUNT", "Open", "check who they are first"),
        queue("Employer Job Disputes", "JOB_DISPUTE", "Review", "postings and applications"),
        queue("Data Corrections", "DATA_CORRECTION", "Resolve", "wrong or missing records"),
        queue("Interview Scheduling Issues", "INTERVIEW", "Open", "clashes and missed calls"),
        { title: "Website Messages", note: s.messages ? `${plural(s.messages, "new message")} from the Contact Us page` : "No new messages from the Contact Us page", href: "/admin/messages?status=NEW", action: "Read" },
      ]}
      insights={[
        { title: "Student Queue", note: plural(s.students, "open ticket"), href: `${LIST}?role=STUDENT` },
        { title: "Employer Queue", note: plural(s.companies, "open ticket"), href: `${LIST}?role=COMPANY` },
        { title: "College Queue", note: plural(s.colleges, "open ticket"), href: `${LIST}?role=COLLEGE` },
        { title: "Response Time Limit", note: `First reply within ${s.slaHours} hours`, href: "/admin/settings/platform#support" },
        { title: "Knowledge Base", note: `${plural(s.faqs, "published answer")}`, href: "/admin/content/library#faqs" },
      ]}
    />
  );
}

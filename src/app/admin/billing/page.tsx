import { BadgeCheck, CalendarClock, CreditCard, TriangleAlert } from "lucide-react";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { billingOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

const LIST = "/admin/subscriptions";
export default async function RevenueAndBilling() {
  const b = await billingOverview(await requireSuperAdminPage());
  return (
    <AdminSection
      title="Revenue & Billing" description="Plans and prices for students, colleges and corporate, and who is on them."
      stats={[
        { label: "Paying Employers", value: b.paying, icon: CreditCard, tone: "success", href: `${LIST}?type=COMPANY&paid=1` },
        { label: "Active Plans", value: b.active, icon: BadgeCheck, href: `${LIST}?paid=1`, hint: "Employers and colleges, trials included" },
        { label: "Invoices Due", value: b.renewals, icon: CalendarClock, tone: b.renewals ? "warning" : "default", href: `${LIST}?due=1`, hint: "In the next 30 days, or past due" },
        { label: "Failed Payments", value: b.pastDue, icon: TriangleAlert, tone: b.pastDue ? "destructive" : "default", href: `${LIST}?status=PAST_DUE`, hint: "Payment not received" },
      ]}
      rowsLink={{ href: LIST, label: "All subscriptions" }}
      rows={[
        { title: "Employer Subscription Plans", note: `${plural(b.companyPlans, "employer")} on a paid plan`, href: `${LIST}?type=COMPANY`, action: "Manage" },
        { title: "College Service Plans", note: `${plural(b.collegePlans, "college")} on a paid plan`, href: `${LIST}?type=COLLEGE`, action: "Manage" },
        { title: "Invoice Reconciliation", note: b.renewals ? `${plural(b.renewals, "invoice")} pending` : "No invoices pending", href: `${LIST}?due=1`, action: "Review" },
        { title: "Refund & Credit Requests", note: b.requests ? plural(b.requests, "open request") : "No open requests", href: "/admin/tickets?category=BILLING", action: "Open" },
      ]}
      insights={[
        { title: "Revenue Analytics", note: b.byPlan.map((p) => `${p.count} ${p.plan}`).join(" · ") || "No active plans yet" },
        { title: "Payment Providers", note: "None connected: payments are recorded here by hand" },
        { title: "Tax Documents", note: "Talentsphere doesn't issue invoices. Use your accounting tool" },
      ]}
    />
  );
}

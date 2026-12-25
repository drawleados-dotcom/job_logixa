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
        { label: "Renewals Due", value: b.renewals, icon: CalendarClock, tone: b.renewals ? "warning" : "default", href: `${LIST}?due=1`, hint: "In the next 30 days, or past due" },
        { label: "Past Due", value: b.pastDue, icon: TriangleAlert, tone: b.pastDue ? "destructive" : "default", href: `${LIST}?status=PAST_DUE`, hint: "Payment not received" },
      ]}
      rowsLink={{ href: LIST, label: "All subscriptions" }}
      rows={[
        { title: "Plans & Prices", note: "What students, colleges and corporate can choose, and what it costs", href: "/admin/plans", action: "Edit" },
        { title: "Plan Requests", note: b.planRequests ? `${plural(b.planRequests, "request")} waiting to be activated` : "No requests waiting", href: "/admin/plans/requests", action: "Review" },
        { title: "Student Plans", note: `${plural(b.studentPlans, "student")} on a paid plan`, href: `${LIST}?type=STUDENT`, action: "Manage" },
        { title: "Employer Subscription Plans", note: `${plural(b.companyPlans, "employer")} on a paid plan`, href: `${LIST}?type=COMPANY`, action: "Manage" },
        { title: "College Service Plans", note: `${plural(b.collegePlans, "college")} on a paid plan`, href: `${LIST}?type=COLLEGE`, action: "Manage" },
        { title: "Renewal Reconciliation", note: b.renewals ? `${plural(b.renewals, "plan")} to check` : "No renewals to check", href: `${LIST}?due=1`, action: "Review" },
        { title: "Refund & Credit Requests", note: b.requests ? plural(b.requests, "open request") : "No open requests", href: "/admin/tickets?category=BILLING", action: "Open" },
      ]}
      insights={[
        { title: "Plan Mix", note: b.byPlan.map((p) => `${p.count} ${p.plan}`).join(" · ") || "No active plans yet" },
        { title: "Payment Providers", note: "None connected: payments are recorded here by hand" },
        { title: "Tax Documents", note: "Talentsphere doesn't issue invoices. Use your accounting tool" },
      ]}
    />
  );
}

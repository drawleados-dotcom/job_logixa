import { Inbox } from "lucide-react";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { listPlanRequests } from "@/lib/services/plans";
import { PLAN_AUDIENCE_IDS, PLAN_AUDIENCES, priceLabel } from "@/lib/plans";
import { EmptyState, FilterBar, FilterSelect, PageHeader, StatusBadge } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { approvePlanRequestAction, declinePlanRequestAction } from "@/server/actions/plans";
import { formatDate, timeAgo } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

/** Students, colleges and companies asking for a paid plan. */
export default async function PlanRequests({ searchParams }: { searchParams: Promise<{ for?: string; view?: string }> }) {
  const actor = await requireSuperAdminPage();
  const sp = await listParams(searchParams);
  const open = sp.view !== "decided";
  const rows = await listPlanRequests(actor, { open, audience: PLAN_AUDIENCE_IDS.find((a) => a === sp.for) });
  return (
    <>
      <PageHeader title="Plan requests" back={{ href: "/admin/plans", label: "Plans & prices" }} description="Collect the payment outside Talentsphere, then activate the plan. It runs for the month or year they chose; renewing the same plan adds to the days left." />
      <FilterBar action="/admin/plans/requests">
        <FilterSelect label="Requests" name="view" defaultValue={sp.view} allLabel="Waiting" options={[{ value: "decided", label: "Decided" }]} />
        <FilterSelect label="From" name="for" defaultValue={sp.for} options={PLAN_AUDIENCE_IDS.map((a) => ({ value: a, label: PLAN_AUDIENCES[a].label }))} />
      </FilterBar>
      {rows.length === 0 ? <EmptyState icon={Inbox} title={open ? "No requests waiting" : "Nothing decided yet"} description={open ? "When someone asks for a paid plan, it shows here." : undefined} /> : (
        <Card><ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="flex flex-wrap items-center gap-2"><span className="break-words font-semibold">{r.who}</span><Badge variant="secondary">{PLAN_AUDIENCES[r.audience].label}</Badge>{!open && <StatusBadge status={r.status} />}</div>
                <p className="mt-1"><b className="font-medium">{r.planName}</b> at {priceLabel(r.price, r.cycle)}</p>
                <p className="mt-1 break-words text-xs text-muted-foreground">{[r.by, r.email, r.phone, open ? `asked ${timeAgo(r.createdAt)}` : r.decidedAt && `decided ${formatDate(r.decidedAt)}`].filter(Boolean).join(" · ")}</p>
                {r.note && <p className="mt-1 text-xs text-muted-foreground">Your note: {r.note}</p>}
              </div>
              {open && (
                <div className="flex shrink-0 gap-2">
                  <ActionButton size="sm" action={approvePlanRequestAction.bind(null, r.id)}
                    confirm={{ title: `Activate ${r.planName} for ${r.who}?`, description: `Do this once you have received ${priceLabel(r.price, r.cycle)}. They are told by email and in Talentsphere.`, input: { label: "Message to them", placeholder: "e.g. Thanks, your payment was received", maxLength: 500 }, confirmLabel: "Activate plan" }}>Activate</ActionButton>
                  <ActionButton size="sm" variant="outline" action={declinePlanRequestAction.bind(null, r.id)}
                    confirm={{ title: `Decline the request from ${r.who}?`, description: "They keep the plan they have now, and are told by email and in Talentsphere.", input: { label: "Reason", placeholder: "Shown to them", maxLength: 500 }, confirmLabel: "Decline" }}>Decline</ActionButton>
                </div>
              )}
            </li>
          ))}
        </ul></Card>
      )}
    </>
  );
}

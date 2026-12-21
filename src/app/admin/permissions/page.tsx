import { Check, Minus } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { ACTIONS, PRINCIPAL_LABEL, SCOPE_NOTE, type Principal, type Scope } from "@/lib/permissions";
import { getPermissionMatrix } from "@/lib/services/permission-matrix";
import { PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EditPermissions } from "./edit";

const PRINCIPALS = Object.keys(PRINCIPAL_LABEL) as Principal[];
const SCOPE_SHORT: Record<Scope, string> = { own: "Own", org: "Org", oversight: "Oversight", override: "Override" };

/** Rendered from lib/permissions.ts, with any Super Admin edits laid over it. */
export default async function PermissionsPage() {
  await requirePortal("SUPER_ADMIN");
  const matrix = await getPermissionMatrix();
  return (
    <>
      <PageHeader title="Roles & permissions" back={{ href: "/admin/security", label: "Security & Audit" }} description="Who can view, create, edit, approve, export and delete what. Data is always scoped to the user's own organization or records. Use Edit on an area to change its permissions; every change is recorded in the audit log." />
      <Card className="mb-6"><CardContent className="flex flex-wrap gap-x-6 gap-y-1 pt-5 text-xs text-muted-foreground">
        <span><Check className="mr-1 inline h-3 w-3 text-success" />Allowed</span>
        {(Object.keys(SCOPE_NOTE) as Scope[]).map((s) => <span key={s}><b className="text-foreground">{SCOPE_SHORT[s]}</b> — {SCOPE_NOTE[s]}</span>)}
      </CardContent></Card>
      <div className="space-y-4">
        {matrix.map((cap) => (
          <Card key={cap.key}>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{cap.label}</CardTitle>
                {cap.edited && <Badge variant="warning" title="Changed from the default permissions">Edited</Badge>}
              </div>
              <EditPermissions capKey={cap.key} label={cap.label} grants={cap.grants} edited={cap.edited} />
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-3 font-medium">Role</th>{ACTIONS.map((a) => <th key={a} className="px-2 py-1 font-medium capitalize">{a}</th>)}</tr></thead>
                <tbody>
                  {PRINCIPALS.filter((p) => cap.grants[p]).map((p) => (
                    <tr key={p} className="border-t">
                      <td className="py-1.5 pr-3 font-medium">{PRINCIPAL_LABEL[p]}</td>
                      {ACTIONS.map((a) => {
                        const g = cap.grants[p]?.[a];
                        return <td key={a} className="px-2 py-1.5">{g === true ? <Check className="h-4 w-4 text-success" aria-label="allowed" /> : g ? <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary" title={SCOPE_NOTE[g]}>{SCOPE_SHORT[g]}</span> : <Minus className="h-4 w-4 text-muted-foreground/40" aria-label="not allowed" />}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {PRINCIPALS.filter((p) => !cap.grants[p]).length > 0 && <p className="mt-2 text-xs text-muted-foreground">No access: {PRINCIPALS.filter((p) => !cap.grants[p]).map((p) => PRINCIPAL_LABEL[p]).join(", ")}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Trainer / Mentor permissions (training and live projects) arrive with the Phase 2 Training & Live Projects release.</p>
    </>
  );
}

import { requireSuperAdminPage } from "@/lib/auth/current";
import { listPlatformAdmins } from "@/lib/services/platform";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { userStatusAction } from "@/server/actions/admin";
import { formatDate } from "@/lib/utils";
import { InviteAdminForm } from "./form";

export default async function PlatformAdminsPage() {
  const actor = await requireSuperAdminPage();
  const admins = await listPlatformAdmins(actor);
  return (
    <>
      <PageHeader title="Platform admins" back={{ href: "/admin/security", label: "Security & Audit" }} description="Platform Admins handle approvals, moderation and support. Only Super Admins can change settings, billing, roles and admin accounts." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card><Table>
          <THead><TR><TH>Name</TH><TH>Role</TH><TH>Status</TH><TH>2FA</TH><TH>Last sign-in</TH><TH></TH></TR></THead>
          <TBody>{admins.map((a) => (
            <TR key={a.id}>
              <TD><div className="font-medium">{a.name}</div><div className="text-xs text-muted-foreground">{a.email}</div></TD>
              <TD>{a.role === "SUPER_ADMIN" ? "Super Admin" : "Platform Admin"}</TD>
              <TD><StatusBadge status={a.status} /></TD>
              <TD>{a.mfaEnabledAt ? <span className="text-success">On</span> : <span className="text-warning">Off</span>}</TD>
              <TD>{formatDate(a.lastLoginAt)}</TD>
              <TD>{a.role === "PLATFORM_ADMIN" && (a.status === "SUSPENDED"
                ? <ActionButton size="sm" variant="outline" action={userStatusAction.bind(null, a.id, "ACTIVE")}>Reactivate</ActionButton>
                : <ActionButton size="sm" variant="ghost" className="text-destructive" confirm={`Suspend ${a.name}? They are signed out immediately.`} action={userStatusAction.bind(null, a.id, "SUSPENDED")}>Suspend</ActionButton>)}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
        <Card className="h-fit"><CardHeader><CardTitle>Invite a platform admin</CardTitle></CardHeader><CardContent><InviteAdminForm /></CardContent></Card>
      </div>
    </>
  );
}

"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { adminMemberRoleAction } from "@/server/actions/admin";
import { NativeSelect } from "@/components/ui/input";
import { ORG_ROLES_COLLEGE, ORG_ROLES_COMPANY } from "@/lib/constants";

export function AdminRoleSelect({ memberId, value, type }: { memberId: string; value: string; type: "COMPANY" | "COLLEGE" }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const roles = type === "COMPANY" ? ORG_ROLES_COMPANY : ORG_ROLES_COLLEGE;
  return (
    <NativeSelect className="h-8 w-40" defaultValue={value} disabled={pending} onChange={(e) => { const v = e.target.value; start(async () => { const r = await adminMemberRoleAction(memberId, v); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); }); }}>
      {roles.map((r) => <option key={r} value={r}>{r.replace("_", " ").toLowerCase()}</option>)}
    </NativeSelect>
  );
}

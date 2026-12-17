"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { overrideAcademicsAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { ask } from "@/components/app/confirm";

/** Super Admin override of a college's academic verification. Requires a reason; always audited. */
export function AcademicOverride({ studentId, verified }: { studentId: string; verified: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={async () => {
      const reason = await ask({ title: verified ? "Clear this student's academic verification?" : "Mark this student's academics verified?", description: "This overrides the college and is recorded in the audit log.", input: { label: "Reason", required: true, multiline: true }, confirmLabel: verified ? "Clear (override)" : "Verify (override)", destructive: verified });
      if (!reason) return;
      start(async () => { const r = await overrideAcademicsAction(studentId, !verified, reason); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
    }}>{verified ? "Clear (override)" : "Verify (override)"}</Button>
  );
}

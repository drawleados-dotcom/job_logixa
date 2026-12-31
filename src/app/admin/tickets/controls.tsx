"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { TicketPriority, TicketStatus } from "@prisma/client";
import { ticketAction } from "@/server/actions/admin";
import { NativeSelect } from "@/components/ui/input";

export function TicketControls({ id, status, priority, owner, admins }: { id: string; status: TicketStatus; priority: TicketPriority; owner: { id: string; name: string } | null; admins: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const save = (v: { status?: TicketStatus; priority?: TicketPriority; ownerId?: string | null }) => start(async () => { const r = await ticketAction(id, v); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  // An owner who is no longer an active admin still shows, until someone else takes the ticket.
  const owners = owner && !admins.some((a) => a.id === owner.id) ? [...admins, owner] : admins;
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <label className="flex items-center gap-1">Owner <NativeSelect disabled={pending} className="h-8 w-44" value={owner?.id ?? ""} onChange={(e) => save({ ownerId: e.target.value || null })}><option value="">Not assigned</option>{owners.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect></label>
      <label className="flex items-center gap-1">Status <NativeSelect disabled={pending} className="h-8 w-36" value={status} onChange={(e) => save({ status: e.target.value as TicketStatus })}>{["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((s) => <option key={s}>{s}</option>)}</NativeSelect></label>
      <label className="flex items-center gap-1">Priority <NativeSelect disabled={pending} className="h-8 w-28" value={priority} onChange={(e) => save({ priority: e.target.value as TicketPriority })}>{["LOW", "MEDIUM", "HIGH", "URGENT"].map((s) => <option key={s}>{s}</option>)}</NativeSelect></label>
    </div>
  );
}

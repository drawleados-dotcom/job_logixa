"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Pencil, Plus } from "lucide-react";
import type { PartnershipStage } from "@prisma/client";
import { partnershipSchema } from "@/lib/validation/college";
import { movePartnershipAction, upsertPartnershipAction, uploadMouAction, deletePartnershipAction } from "@/server/actions/college";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn, formatDate, humanize } from "@/lib/utils";

type Company = { id: string; name: string; industry: string | null };

export function PartnershipDialog({ companies, item }: { companies: Company[]; item?: any }) {
  const [open, setOpen] = React.useState(false);
  const d = (v?: string | null) => (v ? v.slice(0, 10) : "");
  const { form, onSubmit, pending } = useActionForm(partnershipSchema, upsertPartnershipAction, {
    defaultValues: { id: item?.id ?? "", companyId: item?.companyId ?? "", companyName: item?.companyName ?? "", industry: item?.industry ?? "", contactName: item?.contactName ?? "", contactEmail: item?.contactEmail ?? "", contactPhone: item?.contactPhone ?? "", type: item?.type ?? "RECRUITMENT", stage: item?.stage ?? "PROSPECT", startDate: d(item?.startDate), expiryDate: d(item?.expiryDate), lastInteractionAt: d(item?.lastInteractionAt), nextFollowUpAt: d(item?.nextFollowUpAt), notes: item?.notes ?? "" } as never,
    onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{item ? <button aria-label="Edit" onPointerDown={(e) => e.stopPropagation()}><Pencil className="h-3.5 w-3.5 text-muted-foreground" /></button> : <Button><Plus /> Add partnership</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{item ? "Edit" : "New"} partnership</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FSelect form={form} name="companyId" label="Link to Talentsphere company (optional)" placeholder="Not on Talentsphere" options={companies.map((c) => ({ value: c.id, label: c.name }))} onChange={(e) => { const c = companies.find((x) => x.id === e.target.value); if (c) { form.setValue("companyName", c.name); form.setValue("industry", c.industry ?? ""); } form.setValue("companyId", e.target.value); }} />
          <FInput form={form} name="companyName" label="Company name" required />
          <FInput form={form} name="industry" label="Industry" />
          <FSelect form={form} name="type" label="Partnership type" options={["RECRUITMENT", "INTERNSHIP", "TRAINING", "RESEARCH", "CSR"].map((v) => ({ value: v, label: humanize(v) }))} />
          <FInput form={form} name="contactName" label="Contact person" />
          <FInput form={form} name="contactEmail" label="Email" type="email" />
          <FInput form={form} name="contactPhone" label="Phone" />
          <FSelect form={form} name="stage" label="Stage" options={["PROSPECT", "CONTACTED", "MEETING_SCHEDULED", "DISCUSSION", "MOU_PENDING", "ACTIVE_PARTNER", "INACTIVE"].map((v) => ({ value: v, label: humanize(v) }))} />
          <FInput form={form} name="startDate" label="Start date" type="date" />
          <FInput form={form} name="expiryDate" label="Expiry date" type="date" />
          <FInput form={form} name="lastInteractionAt" label="Last interaction" type="date" />
          <FInput form={form} name="nextFollowUpAt" label="Next follow-up" type="date" />
          <FTextarea form={form} name="notes" label="Notes" rows={3} className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Card_({ p, companies }: { p: any; companies: Company[] }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: p.id });
  const overdue = p.nextFollowUpAt && new Date(p.nextFollowUpAt) < new Date();
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)`, zIndex: 50, position: "relative" } : undefined} className="cursor-grab touch-none rounded-2xl border bg-card p-3 text-sm shadow-sm">
      <div className="flex items-start justify-between gap-2"><span className="font-medium">{p.companyName}</span><PartnershipDialog companies={companies} item={p} /></div>
      <div className="text-xs text-muted-foreground">{humanize(p.type)}{p.contactName && ` · ${p.contactName}`}</div>
      {p.nextFollowUpAt && <Badge variant={overdue ? "destructive" : "outline"} className="mt-1">Follow up {formatDate(p.nextFollowUpAt)}</Badge>}
      {p.expiryDate && <div className="mt-1 text-[11px] text-muted-foreground">Expires {formatDate(p.expiryDate)}</div>}
      <div className="mt-2 flex flex-wrap items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
        {p.mouUrl ? <a href={p.mouUrl} className="text-xs text-primary hover:underline">MoU</a> : null}
        <UploadForm action={uploadMouAction.bind(null, p.id)} success="MoU uploaded"><label className="cursor-pointer text-xs text-primary">{p.mouUrl ? "Replace MoU" : "Upload MoU"}<input type="file" name="file" accept=".pdf,.docx" className="hidden" onChange={(e) => e.currentTarget.form?.requestSubmit()} /></label></UploadForm>
        <ActionButton size="sm" variant="ghost" className="h-6 px-1 text-xs text-destructive" confirm="Delete partnership?" action={deletePartnershipAction.bind(null, p.id)}>Delete</ActionButton>
      </div>
    </div>
  );
}

function Col({ stage, children, count }: { stage: string; children: React.ReactNode; count: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div ref={setNodeRef} className={cn("w-64 shrink-0 rounded-xl bg-muted/50 p-2", isOver && "ring-2 ring-primary/40")}>
      <div className="flex justify-between px-2 py-1.5 text-xs font-semibold uppercase text-muted-foreground"><span>{humanize(stage)}</span><span>{count}</span></div>
      <div className="flex min-h-[80px] flex-col gap-2">{children}</div>
    </div>
  );
}

export function PartnershipBoard({ items: init, stages, companies }: { items: any[]; stages: PartnershipStage[]; companies: Company[] }) {
  const [items, setItems] = React.useState(init);
  React.useEffect(() => setItems(init), [init]);
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const onEnd = async (e: DragEndEvent) => {
    const to = e.over?.id as PartnershipStage | undefined;
    const it = items.find((x) => x.id === e.active.id);
    if (!to || !it || it.stage === to) return;
    const from = it.stage;
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, stage: to } : x)));
    const r = await movePartnershipAction(it.id, to);
    if (r.ok) router.refresh(); else { setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, stage: from } : x))); toast.error(r.error); }
  };
  return (
    <DndContext sensors={sensors} onDragEnd={onEnd}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4"><div className="flex gap-3">
        {stages.map((s) => { const col = items.filter((i) => i.stage === s); return <Col key={s} stage={s} count={col.length}>{col.map((p) => <Card_ key={p.id} p={p} companies={companies} />)}</Col>; })}
      </div></div>
    </DndContext>
  );
}

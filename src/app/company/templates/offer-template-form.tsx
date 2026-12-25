"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { offerTemplateSchema } from "@/lib/validation/hiring";
import { saveOfferTemplateAction } from "@/server/actions/company";
import { useActionForm, FInput, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const SAMPLE = `Dear {{candidateName}},

We are delighted to offer you the position of {{jobTitle}} at {{companyName}}, based in {{location}}.

Your annual cost to company will be {{salary}}, with a joining bonus of {{bonus}}. Your expected date of joining is {{joiningDate}}.

This offer is subject to verification of your academic records and documents. Please accept the offer on Talentsphere by the date shown.

We look forward to welcoming you to the team.

Warm regards,
Talent Acquisition, {{companyName}}`;

export function TemplateDialog({ template }: { template?: { id: string; name: string; title: string; body: string } }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(offerTemplateSchema, (v) => saveOfferTemplateAction(template?.id ?? null, v), {
    defaultValues: template ?? { name: "Standard full-time offer", title: "Offer of Employment", body: SAMPLE },
    onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{template ? <Button size="sm" variant="outline">Edit</Button> : <Button><Plus /> New template</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{template ? "Edit template" : "New offer template"}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FInput form={form} name="name" label="Template name" required />
            <FInput form={form} name="title" label="Letter title" required />
          </div>
          <FTextarea form={form} name="body" label="Letter body" rows={14} required />
          <div className="flex justify-end"><Button type="submit" loading={pending}>Save template</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";
import * as React from "react";
import { hrContactSchema, placementContactSchema } from "@/lib/validation/org";
import { saveContactAction } from "@/server/actions/org";
import { HrContactFields } from "@/components/forms/company-profile-form";
import { PlacementContactFields } from "@/components/forms/college-profile-form";
import { useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * The first job after approval: a popup for the HR contact (company) or placement officer (college) that
 * onboarding leaves out. Closing it puts it off until the portal is next opened; saving it ends it.
 */
export function ContactPrompt({ type, orgName, values }: { type: "COMPANY" | "COLLEGE"; orgName: string; values: Record<string, string> }) {
  const [open, setOpen] = React.useState(true);
  const company = type === "COMPANY";
  const { form, onSubmit, pending } = useActionForm(company ? hrContactSchema : placementContactSchema, saveContactAction, { defaultValues: values as never, onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{company ? "Add your HR contact" : "Add your placement officer"}</DialogTitle>
          <DialogDescription>{orgName} is approved. First, tell us who {company ? "handles hiring" : "runs placements"} there. You can change this later in your profile.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {company ? <HrContactFields form={form} /> : <PlacementContactFields form={form} phoneRequired />}
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Later</Button>
            <Button type="submit" loading={pending}>Save contact</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

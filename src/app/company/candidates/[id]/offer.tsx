"use client";
import * as React from "react";
import { offerSchema } from "@/lib/validation/hiring";
import { createOfferAction, sendOfferAction, withdrawOfferAction, hireAction, uploadOfferLetterAction } from "@/server/actions/company";
import { useActionForm, FInput, FTextarea } from "@/components/app/form";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { StatusBadge, DL } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatMoney } from "@/lib/utils";

function OfferForm({ appId, jobTitle, offer, isInternship }: { appId: string; jobTitle: string; offer: any; isInternship: boolean }) {
  const { form, onSubmit, pending } = useActionForm(offerSchema, createOfferAction, {
    defaultValues: { applicationId: appId, title: offer?.title ?? jobTitle, salary: offer?.salary ?? "", currency: offer?.currency ?? "INR", bonus: offer?.bonus ?? "", joiningDate: offer?.joiningDate?.slice(0, 10) ?? "", location: offer?.location ?? "", notes: offer?.notes ?? "", expiresAt: offer?.expiresAt?.slice(0, 10) ?? "" } as never,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <FInput form={form} name="title" label="Offer title" required />
      <FInput form={form} name="salary" label={isInternship ? "Stipend (per month)" : "Annual CTC"} type="number" required />
      <FInput form={form} name="currency" label="Currency" maxLength={3} />
      <FInput form={form} name="bonus" label="Joining bonus" type="number" />
      <FInput form={form} name="joiningDate" label="Joining date" type="date" required />
      <FInput form={form} name="expiresAt" label="Respond by" type="date" />
      <FInput form={form} name="location" label="Location" className="sm:col-span-2" />
      <FTextarea form={form} name="notes" label="Notes for candidate" rows={3} className="sm:col-span-2" />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{offer ? "Update draft" : "Create offer draft"}</Button></div>
    </form>
  );
}

export function OfferPanel({ appId, stage, offer, letterUrl, jobTitle, canRecruit, isInternship }: { appId: string; stage: string; offer: any; letterUrl: string | null; jobTitle: string; canRecruit: boolean; isInternship: boolean }) {
  const editable = !offer || ["DRAFT", "DECLINED", "WITHDRAWN"].includes(offer.status);
  if (!offer && stage !== "SELECTED") return <p className="text-sm text-muted-foreground">Move the candidate to <b>Selected</b> to create an offer.</p>;
  return (
    <div className="space-y-5">
      {offer && (
        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between"><span className="font-semibold">{offer.title}</span><StatusBadge status={offer.status} /></div>
          <DL items={[["Compensation", formatMoney(offer.salary, offer.currency)], ["Bonus", offer.bonus ? formatMoney(offer.bonus, offer.currency) : "—"], ["Joining", formatDate(offer.joiningDate)], ["Respond by", formatDate(offer.expiresAt)], ["Sent", formatDate(offer.sentAt)], ["Responded", formatDate(offer.respondedAt)]]} />
          {offer.declineReason && <p className="text-sm text-destructive">Decline reason: {offer.declineReason}</p>}
          {letterUrl && <a href={letterUrl} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">View offer letter</a>}
          {canRecruit && (
            <div className="flex flex-wrap gap-2">
              {["DRAFT", "SENT"].includes(offer.status) && (
                <UploadForm action={uploadOfferLetterAction.bind(null, offer.id, appId)} success="Offer letter uploaded" className="flex gap-2">
                  <Input type="file" name="file" accept=".pdf,.docx" required className="max-w-[220px]" /><Button type="submit" size="sm" variant="outline">{letterUrl ? "Replace letter" : "Upload letter"}</Button>
                </UploadForm>
              )}
              {offer.status === "DRAFT" && stage === "SELECTED" && <ActionButton size="sm" confirm="Send this offer to the candidate?" action={() => sendOfferAction(offer.id, appId)}>Send offer</ActionButton>}
              {["DRAFT", "SENT"].includes(offer.status) && <ActionButton size="sm" variant="outline" className="text-destructive" confirm="Withdraw this offer?" action={() => withdrawOfferAction(offer.id, appId)}>Withdraw</ActionButton>}
              {offer.status === "ACCEPTED" && stage === "OFFER_RELEASED" && <ActionButton size="sm" variant="success" confirm="Mark candidate as hired?" action={() => hireAction(appId)}>Mark as hired</ActionButton>}
            </div>
          )}
          {offer.status === "SENT" && <p className="text-xs text-muted-foreground">Waiting for the candidate to respond.</p>}
          {stage === "HIRED" && <p className="text-sm font-medium text-success">Hired 🎉</p>}
        </div>
      )}
      {canRecruit && editable && stage === "SELECTED" && <OfferForm appId={appId} jobTitle={jobTitle} offer={offer} isInternship={isInternship} />}
    </div>
  );
}

"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { offerSchema } from "@/lib/validation/hiring";
import { createOfferAction, sendOfferAction, withdrawOfferAction, hireAction, uploadOfferLetterAction, offerClarificationReplyAction } from "@/server/actions/company";
import { useActionForm, FInput, FTextarea, FSelect } from "@/components/app/form";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { FPlace } from "@/components/app/place-field";
import { StatusBadge, DL } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Textarea } from "@/components/ui/input";
import { INBOX_LIMITS } from "@/lib/constants";
import { formatDate, formatDateTime, formatMoney, humanize } from "@/lib/utils";

type Template = { id: string; name: string };

function OfferForm({ appId, jobTitle, offer, isInternship, templates }: { appId: string; jobTitle: string; offer: any; isInternship: boolean; templates: Template[] }) {
  const { form, onSubmit, pending } = useActionForm(offerSchema, createOfferAction, {
    defaultValues: { applicationId: appId, title: offer?.title ?? jobTitle, salary: offer?.salary ?? "", currency: offer?.currency ?? "INR", bonus: offer?.bonus ?? "", joiningDate: offer?.joiningDate?.slice(0, 10) ?? "", location: offer?.location ?? "", notes: offer?.notes ?? "", expiresAt: offer?.expiresAt?.slice(0, 10) ?? "", templateId: offer?.templateId ?? "" } as never,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <FSelect form={form} name="templateId" label="Offer letter template" placeholder="No template (upload a letter)" options={templates.map((t) => ({ value: t.id, label: t.name }))} className="sm:col-span-2"
        hint={templates.length ? "The letter is generated from the approved template when you send the offer." : "No approved templates yet — create one under Offers → Templates."} />
      <FInput form={form} name="title" label="Offer title" required />
      <FInput form={form} name="salary" label={isInternship ? "Stipend (per month)" : "Annual CTC"} type="number" required />
      <FInput form={form} name="currency" label="Currency" maxLength={3} />
      <FInput form={form} name="bonus" label="Joining bonus" type="number" />
      <FInput form={form} name="joiningDate" label="Joining date" type="date" required />
      <FInput form={form} name="expiresAt" label="Respond by" type="date" />
      <FPlace form={form} name="location" label="Location" className="sm:col-span-2" remoteOption placeholder="City, or Remote" />
      <FTextarea form={form} name="notes" label="Notes for candidate" rows={3} className="sm:col-span-2" />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{offer ? (offer.status === "DRAFT" ? "Update draft" : "Create new version") : "Create offer draft"}</Button></div>
    </form>
  );
}

const EVENT_LABEL: Record<string, string> = {
  CREATED: "Offer drafted", UPDATED: "Revised", SENT: "Sent to candidate", CLARIFICATION_REQUESTED: "Candidate asked", CLARIFICATION_RESPONDED: "You replied",
  ACCEPTED: "Accepted", DECLINED: "Declined", WITHDRAWN: "Withdrawn", JOINED: "Joining confirmed",
};

function History({ events }: { events: any[] }) {
  if (!events?.length) return null;
  return (
    <div>
      <div className="mb-2 text-sm font-semibold">History</div>
      <ol className="space-y-2 border-l pl-4 text-sm">
        {events.map((e) => (
          <li key={e.id}>
            <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{EVENT_LABEL[e.type] ?? humanize(e.type)}</span><span className="text-xs text-muted-foreground">v{e.version} · {formatDateTime(e.createdAt)}</span></div>
            {e.message && <p className={e.type === "CLARIFICATION_REQUESTED" ? "rounded-md bg-warning/10 p-2" : "text-muted-foreground"}>{e.message}</p>}
            {e.snapshot && ["CREATED", "UPDATED"].includes(e.type) && <p className="text-xs text-muted-foreground">{formatMoney(e.snapshot.salary, e.snapshot.currency)} · joining {formatDate(e.snapshot.joiningDate)}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ClarificationReply({ offerId, appId }: { offerId: string; appId: string }) {
  const router = useRouter();
  const [text, setText] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <div className="space-y-2 rounded-xl border border-warning/40 p-3">
      <div className="text-sm font-medium">Reply to the candidate&apos;s question</div>
      <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply" />
      <Button size="sm" loading={pending} disabled={!text.trim()} onClick={() => start(async () => { const r = await offerClarificationReplyAction(offerId, appId, text); if (r.ok) { toast.success(r.message); setText(""); router.refresh(); } else toast.error(r.error); })}>Send reply</Button>
    </div>
  );
}

/** Marks the candidate hired, with the welcome message from Templates, which can be changed first. */
function ConfirmJoining({ appId, joiningDate, candidateName, welcome }: { appId: string; joiningDate: string; candidateName: string; welcome: string }) {
  const router = useRouter();
  const [date, setDate] = React.useState(joiningDate.slice(0, 10) <= new Date().toISOString().slice(0, 10) ? joiningDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
  const [send, setSend] = React.useState(true);
  const [body, setBody] = React.useState(welcome);
  const [pending, start] = React.useTransition();
  return (
    <div className="space-y-3 rounded-2xl border p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <Checkbox checked={send} onChange={(e) => setSend(e.target.checked)} /> Send the welcome message to {candidateName.split(" ")[0]}
      </label>
      {send && (
        <>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} maxLength={INBOX_LIMITS.length} aria-label="Welcome message" />
          <p className="text-xs text-muted-foreground">Shown to the candidate in My applications. <Link href="/company/templates" className="text-primary hover:underline">Edit the template</Link></p>
        </>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">Joined on<Input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="h-9" /></label>
        <Button size="sm" variant="success" loading={pending} onClick={() => {
          if (send && !body.trim()) return void toast.error("Write the message");
          start(async () => { const r = await hireAction(appId, date, send ? body : undefined); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
        }}>{send ? "Confirm joining and send" : "Confirm joining"}</Button>
      </div>
    </div>
  );
}

export function OfferPanel({ appId, stage, offer, letterUrl, jobTitle, canRecruit, isInternship, templates, candidateName, welcome }: { candidateName: string; /** The Hired message, filled in for this candidate. */ welcome: string; appId: string; stage: string; offer: any; letterUrl: string | null; jobTitle: string; canRecruit: boolean; isInternship: boolean; templates: Template[] }) {
  const editable = !offer || ["DRAFT", "DECLINED", "WITHDRAWN"].includes(offer.status);
  if (!offer && stage !== "SELECTED") return <p className="text-sm text-muted-foreground">Move the candidate to <b>Selected</b> to create an offer.</p>;
  const events: any[] = offer?.events ?? [];
  const lastQuestion = [...events].reverse().find((e) => e.type === "CLARIFICATION_REQUESTED");
  const answered = lastQuestion && events.some((e) => e.type === "CLARIFICATION_RESPONDED" && e.createdAt > lastQuestion.createdAt);
  return (
    <div className="space-y-5">
      {offer && (
        <div className="space-y-3 rounded-2xl border p-4">
          <div className="flex items-center justify-between"><span className="font-semibold">{offer.title} <span className="text-xs font-normal text-muted-foreground">v{offer.version}</span></span><StatusBadge status={offer.joinedAt ? "HIRED" : offer.status} label={offer.joinedAt ? "Joined" : undefined} /></div>
          <DL items={[["Compensation", formatMoney(offer.salary, offer.currency)], ["Bonus", offer.bonus ? formatMoney(offer.bonus, offer.currency) : "—"], ["Joining", formatDate(offer.joiningDate)], ["Respond by", formatDate(offer.expiresAt)], ["Sent", formatDateTime(offer.sentAt)], ["Responded", formatDateTime(offer.respondedAt)], ...(offer.joinedAt ? [["Joined on", formatDate(offer.joinedAt)] as [string, string]] : [])]} />
          {offer.declineReason && <p className="text-sm text-destructive">Decline reason: {offer.declineReason}</p>}
          {letterUrl ? <a href={letterUrl} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">View offer letter</a> : offer.templateId && offer.status === "DRAFT" && <p className="text-xs text-muted-foreground">The letter will be generated from the template when the offer is sent.</p>}
          {canRecruit && (
            <div className="flex flex-wrap gap-2">
              {["DRAFT", "SENT"].includes(offer.status) && !offer.templateId && (
                <UploadForm action={uploadOfferLetterAction.bind(null, offer.id, appId)} success="Offer letter uploaded" className="flex gap-2">
                  <Input type="file" name="file" accept=".pdf,.docx" required className="max-w-[220px]" /><Button type="submit" size="sm" variant="outline">{letterUrl ? "Replace letter" : "Upload letter"}</Button>
                </UploadForm>
              )}
              {offer.status === "DRAFT" && stage === "SELECTED" && <ActionButton size="sm" confirm="Send this offer to the candidate?" action={() => sendOfferAction(offer.id, appId)}>Send offer</ActionButton>}
              {["DRAFT", "SENT"].includes(offer.status) && <ActionButton size="sm" variant="outline" className="text-destructive" confirm="Withdraw this offer?" action={() => withdrawOfferAction(offer.id, appId)}>Withdraw</ActionButton>}
            </div>
          )}
          {canRecruit && offer.status === "ACCEPTED" && stage === "OFFER_RELEASED" && <ConfirmJoining appId={appId} joiningDate={offer.joiningDate} candidateName={candidateName} welcome={welcome} />}
          {offer.status === "SENT" && <p className="text-xs text-muted-foreground">Waiting for the candidate to respond.</p>}
          {canRecruit && offer.status === "SENT" && lastQuestion && !answered && <ClarificationReply offerId={offer.id} appId={appId} />}
          {stage === "HIRED" && <p className="text-sm font-medium text-success">Joined 🎉</p>}
          <History events={events} />
        </div>
      )}
      {canRecruit && editable && stage === "SELECTED" && <OfferForm appId={appId} jobTitle={jobTitle} offer={offer} isInternship={isInternship} templates={templates} />}
      {canRecruit && <p className="text-xs text-muted-foreground"><Link href="/company/templates?tab=offers" className="text-primary hover:underline">Manage offer templates</Link></p>}
    </div>
  );
}

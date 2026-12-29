"use client";
import { accountSchema, changePasswordSchema, setPasswordSchema } from "@/lib/validation/auth";
import { privacySchema } from "@/lib/validation/student";
import { changePasswordAction, setPasswordAction, updateAccountAction } from "@/server/actions/auth";
import { updatePrivacyAction } from "@/server/actions/student";
import { requisitionSettingsSchema } from "@/lib/validation/requisition";
import { updateRequisitionSettingsAction } from "@/server/actions/company";
import { FSelect } from "./form";
import { useActionForm, FInput, FCheckbox } from "./form";
import { PasswordRules } from "@/components/auth/password-rules";
import { Button } from "@/components/ui/button";
import { followingNumbers } from "@/lib/utils";

export function AccountForm({ name }: { name: string }) {
  const { form, onSubmit, pending } = useActionForm(accountSchema, updateAccountAction, { defaultValues: { name } });
  return <form onSubmit={onSubmit} className="flex items-end gap-2" noValidate><FInput form={form} name="name" label="Display name" className="flex-1" /><Button type="submit" loading={pending}>Save</Button></form>;
}
/** Change the password, or set a first one for an account that signs in with a social account. */
export function PasswordForm({ hasPassword = true }: { hasPassword?: boolean }) {
  return hasPassword ? <ChangePasswordForm /> : <SetPasswordForm />;
}
function SetPasswordForm() {
  const { form, onSubmit, pending } = useActionForm(setPasswordSchema, setPasswordAction, { reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <p className="text-sm text-muted-foreground">You sign in with a connected account. Add a password to also sign in with your email.</p>
      <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" checkOnBlur />
      <PasswordRules form={form} />
      <FInput form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
      <Button type="submit" loading={pending}>Set password</Button>
    </form>
  );
}
function ChangePasswordForm() {
  const { form, onSubmit, pending } = useActionForm(changePasswordSchema, changePasswordAction, { reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FInput form={form} name="current" label="Current password" type="password" autoComplete="current-password" />
      <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" checkOnBlur />
      <PasswordRules form={form} />
      <FInput form={form} name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
      <Button type="submit" loading={pending}>Update password</Button>
    </form>
  );
}
export function PrivacyForm(v: { shareWithCollege: boolean; openToRecruiters: boolean }) {
  const { form, onSubmit, pending } = useActionForm(privacySchema, updatePrivacyAction, { defaultValues: v });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FCheckbox form={form} name="shareWithCollege" label="Share my resumes, portfolio and applications with my verified college" hint="Lets your placement office track and support your applications." />
      <FCheckbox form={form} name="openToRecruiters" label="I'm open to recruiters contacting me" />
      <Button type="submit" loading={pending}>Save privacy settings</Button>
    </form>
  );
}

/** Company: format of auto-generated job Requisition IDs, e.g. DO-2026-001. */
export function RequisitionForm({ prefix, year, years, nextId, canEdit }: { prefix: string; year: number; years: number[]; nextId: string; canEdit: boolean }) {
  const { form, onSubmit, pending } = useActionForm(requisitionSettingsSchema, updateRequisitionSettingsAction, { defaultValues: { prefix, year } });
  const p = String(form.watch("prefix") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "") || prefix;
  const y = form.watch("year") ?? year;
  const sameFormat = p === prefix && Number(y) === year;
  const example = sameFormat ? nextId : `${p}-${y}-001`;
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <FInput form={form} name="prefix" label="Company code" maxLength={6} disabled={!canEdit} hint="First and last letter of your company name" className="[&_input]:uppercase" />
        <FSelect form={form} name="year" label="Year" disabled={!canEdit} options={years.map((x) => ({ value: String(x), label: String(x) }))} />
      </div>
      <p className="text-sm text-muted-foreground">Next job will get <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{example}</span>, then {followingNumbers(example).join(", ")}…</p>
      {canEdit ? <Button type="submit" loading={pending}>Save</Button> : <p className="text-xs text-muted-foreground">Only the company owner or an admin can change this.</p>}
    </form>
  );
}

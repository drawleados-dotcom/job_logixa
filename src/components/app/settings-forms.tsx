"use client";
import { accountSchema, changePasswordSchema, setPasswordSchema } from "@/lib/validation/auth";
import { privacySchema } from "@/lib/validation/student";
import { changePasswordAction, setPasswordAction, updateAccountAction } from "@/server/actions/auth";
import { updatePrivacyAction } from "@/server/actions/student";
import { useActionForm, FInput, FCheckbox } from "./form";
import { Button } from "@/components/ui/button";

export function AccountForm({ name }: { name: string }) {
  const { form, onSubmit, pending } = useActionForm(accountSchema, updateAccountAction, { defaultValues: { name } });
  return <form onSubmit={onSubmit} className="flex items-end gap-2" noValidate><FInput form={form} name="name" label="Display name" className="flex-1" /><Button type="submit" loading={pending}>Save</Button></form>;
}
/** Change the password, or set a first one for an account that signs in with Google / Microsoft. */
export function PasswordForm({ hasPassword = true }: { hasPassword?: boolean }) {
  return hasPassword ? <ChangePasswordForm /> : <SetPasswordForm />;
}
function SetPasswordForm() {
  const { form, onSubmit, pending } = useActionForm(setPasswordSchema, setPasswordAction, { reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <p className="text-sm text-muted-foreground">You sign in with Google or Microsoft. Add a password to also sign in with your email.</p>
      <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" />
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
      <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" />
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

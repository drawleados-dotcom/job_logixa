"use client";
import Link from "next/link";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { ArrowLeft, ArrowRight, Building2, Check, GraduationCap, MailCheck, MapPin, School, UserRound } from "lucide-react";
import { toast } from "sonner";
import { registerSchema } from "@/lib/validation/auth";
import { cancelProviderSignupAction, registerAction } from "@/server/actions/auth";
import { ProviderIcon, PROVIDER_NAME, type ProviderId } from "@/components/auth/provider-buttons";
import type { ConnectedAccount } from "@/components/auth/provider-popup";
import { useActionForm, FInput, FCheckbox, FSelect, Field } from "@/components/app/form";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmailCodeInput, EmailCodePanel, useEmailCode } from "./email-code";
import { GoogleConnect } from "./google-connect";

const TYPES = [
  { value: "STUDENT", label: "Student", icon: GraduationCap, desc: "Find jobs & internships" },
  { value: "COMPANY", label: "Employer", icon: Building2, desc: "Hire talent" },
  { value: "COLLEGE", label: "College", icon: School, desc: "Manage placements" },
] as const;

/** Students sign up in three steps; each step's fields are checked before moving on. */
const STEPS = [
  { label: "Personal", title: "Personal details", icon: UserRound, fields: ["name", "email", "emailProof", "phone", "password", "dateOfBirth", "gender"] },
  { label: "Academic", title: "Academic details", icon: GraduationCap, fields: ["collegeId", "collegeName", "university", "collegeCity", "degree", "branch", "graduationYear", "rollNumber"] },
  { label: "Address", title: "Your address", icon: MapPin, fields: ["addressLine", "city", "state", "pincode", "country", "acceptTerms"] },
] as const;

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"].map((g) => ({ value: g, label: g }));

type College = { id: string; name: string; city: string | null; state: string | null; country: string | null; universityAffiliation: string | null };

/** A Google / Microsoft account the student is signing up with (instead of a password). */
type ProviderAccount = { provider: ProviderId; email: string | null; emailVerified: boolean; name: string | null };

export function RegisterForm({ initialType, colleges, countries, degrees, branches, years, partnerOnly, providers, providerAccount: account, emailCode, error }: {
  initialType: "STUDENT" | "COMPANY" | "COLLEGE"; colleges: College[]; countries: string[]; degrees: string[]; branches: string[]; years: number[]; partnerOnly: boolean;
  providers: ProviderId[]; providerAccount: ProviderAccount | null;
  /** Confirm the email with a 6-digit code on the form (local sign-in; Supabase sends its own link). */
  emailCode: boolean; error?: string;
}) {
  const router = useRouter();
  const [done, setDone] = React.useState<{ email: string; devVerifyUrl: string | null } | null>(null);
  const [step, setStep] = React.useState(0);
  const { form, onSubmit, pending } = useActionForm(registerSchema, registerAction, {
    defaultValues: account
      ? { accountType: initialType, name: account.name ?? "", email: account.email ?? "", withProvider: true, orgName: "", country: "India" }
      : { accountType: initialType, name: "", email: "", password: "", orgName: "", country: "India" },
    // The email was confirmed on the form (code, or Google / Microsoft): straight in. Otherwise (Supabase): check your inbox.
    onSuccess: (d) => (d.redirectTo ? router.push(d.redirectTo) : setDone(d)),
    refresh: false,
  });
  const [leaving, startLeaving] = React.useTransition();
  const useOtherMethod = () => startLeaving(async () => {
    const r = await cancelProviderSignupAction();
    if (r.ok) router.refresh(); else toast.error(r.error);
  });
  const type = form.watch("accountType");
  const collegeId = form.watch("collegeId");
  const student = type === "STUDENT";
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  // Email confirmation by code, unless Google / Microsoft already confirmed the address.
  const ec = useEmailCode(form);
  const needCode = emailCode && !account?.emailVerified;
  const proofRefused = errors.emailProof?.message;
  const resetEmailCode = ec.reset;
  React.useEffect(() => { if (proofRefused) resetEmailCode(); }, [proofRefused, resetEmailCode]); // e.g. confirmed hours ago: confirm again
  const emailReady = !needCode || (!!ec.confirmed && ec.confirmed === ec.email);

  // After the email code: a Google account must be connected (unless the sign-up started with one).
  const googleRequired = !account && providers.includes("google");
  const [linked, setLinked] = React.useState<ConnectedAccount | null>(null);
  const [googleError, setGoogleError] = React.useState<string | null>(null);
  const googleRef = React.useRef<HTMLButtonElement>(null);
  /** Before moving on: true when connected (or not needed), otherwise says so. */
  function checkGoogle({ focus = true } = {}) {
    if (!googleRequired || linked) return true;
    setGoogleError("Connect your Google account to continue");
    if (focus) googleRef.current?.focus();
    return false;
  }

  // An error the server (or the final check) found on an earlier step: go back to it.
  const errorKeys = Object.keys(errors).join(",");
  React.useEffect(() => {
    if (!student || step !== 2 || !errorKeys) return;
    const first = STEPS.findIndex((s) => s.fields.some((f) => errorKeys.split(",").includes(f)));
    if (first !== -1 && first < step) setStep(first);
  }, [errorKeys, student, step]);

  // College: Logixa partner colleges first, then colleges worldwide, or a name typed by hand.
  const partners: PlaceOption[] = React.useMemo(
    () => colleges.map((c) => ({ id: c.id, name: c.name, city: c.city, state: c.state, country: c.country ?? "India", cc: "", label: c.name, badge: "On Logixa" })),
    [colleges],
  );
  const [collegeText, setCollegeText] = React.useState("");
  const set = (name: string, value: string) => form.setValue(name as never, value as never, { shouldValidate: form.formState.isSubmitted });
  function typeCollege(text: string) {
    setCollegeText(text);
    set("collegeId", "");
    set("collegeName", partnerOnly ? "" : text);
  }
  function pickCollege(o: PlaceOption) {
    setCollegeText(o.name);
    set("collegeId", o.id ?? "");
    set("collegeName", o.id ? "" : o.name);
    const place = [o.city, o.state, o.country].filter(Boolean).join(", ");
    if (place) set("collegeCity", place);
    const partner = o.id ? colleges.find((c) => c.id === o.id) : null;
    if (partner?.universityAffiliation && !form.getValues("university")) set("university", partner.universityAffiliation);
    if (!o.id && /universit|vidyapeeth|vishwavidyalaya/i.test(o.name) && !form.getValues("university")) set("university", o.name);
  }

  async function next() {
    const ok = await form.trigger(STEPS[step]!.fields as never);
    const confirmed = step !== 0 || !needCode || ec.check({ focus: ok });
    const connected = step !== 0 || !confirmed || checkGoogle({ focus: ok });
    if (ok && confirmed && connected) setStep((s) => Math.min(2, s + 1));
    else if (!ok) {
      const first = STEPS[step]!.fields.find((f) => (form.formState.errors as Record<string, unknown>)[f]);
      if (first) form.setFocus(first as never);
    }
  }

  if (done)
    return (
      <div className="space-y-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><MailCheck className="h-7 w-7" /></span>
        <h1 className="font-display text-3xl font-medium tracking-tight">Check your inbox</h1>
        <p className="text-sm text-muted-foreground">We sent a verification link to <b className="text-foreground">{done.email}</b>. Verify your email to sign in{student ? ", then confirm your mobile number with a one-time code" : ""}.</p>
        {done.devVerifyUrl && (
          <div className="rounded-2xl border border-warning/30 bg-warning/[0.08] p-4 text-sm">
            <b>Email isn&apos;t set up on this server yet,</b> so the message was saved instead of being sent.{" "}
            <a className="font-medium text-primary underline" href={done.devVerifyUrl}>Open the verification link</a>
          </div>
        )}
        <Button asChild variant="outline" className="w-full"><Link href="/login">Back to sign in</Link></Button>
      </div>
    );

  const termsAndSubmit = (
    <>
      <FCheckbox form={form} name="acceptTerms" label="I agree to the Terms of Service and Privacy Policy" />
      <p className="-mt-2 text-xs text-muted-foreground">Read the <Link href="/terms" className="underline" target="_blank">Terms</Link> and <Link href="/privacy" className="underline" target="_blank">Privacy Policy</Link>.</p>
    </>
  );

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Create your account</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{student ? `Step ${step + 1} of 3 · ${STEPS[step]!.title}` : "Choose how you'll use Logixa"}</p>
      </div>
      {error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/[0.06] p-3.5 text-sm text-destructive">{error}</div>}

      <form
        onSubmit={(e) => {
          if (student && step < 2) { e.preventDefault(); void next(); return; }
          if (needCode && !ec.check()) {
            e.preventDefault();
            if (!student) void form.trigger().then(() => ec.check({ focus: false })); // show the other missing fields too
            return;
          }
          if (!checkGoogle()) {
            e.preventDefault();
            if (!student) void form.trigger();
            return;
          }
          void onSubmit(e);
        }}
        className="space-y-5"
        noValidate
      >
        {(!student || step === 0) && (
          <div className="grid grid-cols-3 gap-2 rounded-[1.4rem] bg-muted p-1.5" role="radiogroup" aria-label="Account type">
            {TYPES.map((t) => (
              <button
                type="button"
                role="radio"
                aria-checked={type === t.value}
                key={t.value}
                onClick={() => { form.setValue("accountType", t.value, { shouldValidate: false }); setStep(0); }}
                className={cn("flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center transition-all", type === t.value ? "bg-card shadow-sm ring-1 ring-black/5" : "text-muted-foreground hover:text-foreground")}
              >
                <t.icon className={cn("h-5 w-5", type === t.value ? "text-brand-teal" : "")} />
                <span className="text-sm font-semibold">{t.label}</span>
                <span className="hidden text-[11px] text-muted-foreground sm:block">{t.desc}</span>
              </button>
            ))}
          </div>
        )}

        {student && (
          <ol className="flex items-center gap-2" aria-label="Sign-up steps">
            {STEPS.map((s, i) => (
              <li key={s.label} className="flex flex-1 items-center gap-2 last:flex-none">
                <button
                  type="button"
                  onClick={() => i < step && setStep(i)}
                  disabled={i > step}
                  aria-current={i === step ? "step" : undefined}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-2 rounded-full pl-1 text-sm font-medium transition-colors", i === step ? "pr-4" : "pr-1 sm:pr-4",
                    i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-brand-teal/10 text-brand-teal hover:bg-brand-teal/15" : "bg-muted text-muted-foreground",
                  )}
                >
                  <span className={cn("flex h-8 w-8 items-center justify-center rounded-full text-xs", i === step ? "bg-card text-primary" : i < step ? "bg-brand-teal text-white" : "bg-card")}>
                    {i < step ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className={cn(i !== step && "hidden sm:inline")}>{s.label}</span>
                </button>
                {i < STEPS.length - 1 && <span aria-hidden="true" className={cn("h-0.5 flex-1 rounded-full", i < step ? "bg-brand-teal/50" : "bg-border")} />}
              </li>
            ))}
          </ol>
        )}

        {/* ── Step 1 (or the whole form for employers and colleges) ── */}
        {(!student || step === 0) && (
          <div className="space-y-4">
            {account && (
              <div className="flex items-start gap-3 rounded-2xl bg-muted p-4 text-sm">
                <ProviderIcon provider={account.provider} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p>Signing up with {PROVIDER_NAME[account.provider]}{account.email ? <> as <b className="break-all">{account.email}</b></> : null}. Fill in the rest to finish; you won&apos;t need a password.</p>
                  <button type="button" onClick={useOtherMethod} disabled={leaving} className="mt-1 text-xs font-medium text-primary hover:underline disabled:opacity-50">Use a different sign-up method</button>
                </div>
              </div>
            )}
            <FInput form={form} name="name" label="Full name" autoComplete="name" required />
            {!student && <FInput form={form} name="orgName" label={type === "COMPANY" ? "Registered company name" : "Institution name"} required />}
            <div className={cn("grid gap-4", student && "sm:grid-cols-2")}>
              {needCode
                ? <EmailCodeInput form={form} ec={ec} label={student ? "Email" : "Work email"} />
                : <FInput form={form} name="email" label={student ? "Email" : "Work email"} type="email" autoComplete="email" required
                  readOnly={!!account?.emailVerified} hint={account?.emailVerified ? `Confirmed by ${PROVIDER_NAME[account.provider]}` : undefined} />}
              {/* Under the email on phones; under the email + mobile row on wider screens */}
              {needCode && <EmailCodePanel ec={ec} className={cn(student && "sm:order-last sm:col-span-2")} />}
              {student && <FInput form={form} name="phone" label="Mobile number" type="tel" autoComplete="tel" placeholder="98765 43210" hint="Verified with a one-time code" required />}
            </div>
            {googleRequired && (
              <GoogleConnect
                href={`/auth/oauth/google?intent=register&type=${type}`}
                connected={linked}
                waitingFor={emailReady ? null : "Confirm your email with the 6-digit code first, then connect Google."}
                error={googleError}
                onConnected={(a) => { setLinked(a); setGoogleError(null); }}
                onError={setGoogleError}
                buttonRef={googleRef}
              />
            )}
            {!account && <FInput form={form} name="password" label="Password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" required />}
            {student && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FInput form={form} name="dateOfBirth" label="Date of birth" type="date" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} />
                <FSelect form={form} name="gender" label="Gender" placeholder="Select" options={GENDERS} />
              </div>
            )}
            {!student && termsAndSubmit}
          </div>
        )}

        {/* ── Step 2: academic ── */}
        {student && step === 1 && (
          <div className="space-y-4">
            <Field label="College / institution" required error={errors.collegeId?.message ?? errors.collegeName?.message}
              hint={partnerOnly ? "Registration is open to students of partner colleges." : "Search colleges worldwide by name or city. Not listed? Type its full name."}>
              <PlaceInput kind="college" value={collegeText || form.getValues("collegeName") || colleges.find((c) => c.id === collegeId)?.name || ""} onChange={typeCollege} onPick={pickCollege}
                extra={partners} remote={!partnerOnly} placeholder="e.g. PSG College of Technology" aria-label="College or institution" invalid={!!errors.collegeId} />
            </Field>
            {collegeId && <p className="-mt-2 flex items-center gap-1.5 text-xs font-medium text-brand-teal"><Check className="h-3.5 w-3.5" /> On Logixa: your college verifies you before you can join its campus drives.</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="University" hint="The university your college is affiliated to" error={errors.university?.message}>
                <Controller control={form.control} name="university" render={({ field }) => (
                  <PlaceInput kind="university" value={(field.value as string) ?? ""} onChange={field.onChange} placeholder="e.g. Anna University" aria-label="University" />
                )} />
              </Field>
              <Field label="College location" hint="City where your college is" error={errors.collegeCity?.message}>
                <Controller control={form.control} name="collegeCity" render={({ field }) => (
                  <PlaceInput kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} onPick={(p) => field.onChange(p.label)} placeholder="e.g. Coimbatore" aria-label="College location" />
                )} />
              </Field>
              <FSelect form={form} name="degree" label="Degree / course" placeholder="Select" options={degrees.map((d) => ({ value: d, label: d }))} required />
              <FSelect form={form} name="branch" label="Branch / specialization" placeholder="Select" options={branches.map((b) => ({ value: b, label: b }))} required />
              <FSelect form={form} name="graduationYear" label="Graduation year" placeholder="Select" options={years.map((y) => ({ value: String(y), label: String(y) }))} required />
              <FInput form={form} name="rollNumber" label="Student ID / roll number" required={!!collegeId} hint={collegeId ? undefined : "As issued by your institution"} />
            </div>
          </div>
        )}

        {/* ── Step 3: address ── */}
        {student && step === 2 && (
          <div className="space-y-4">
            <FInput form={form} name="addressLine" label="Address line" autoComplete="street-address" placeholder="House / flat, street, area" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City" required error={errors.city?.message}>
                <Controller control={form.control} name="city" render={({ field }) => (
                  <PlaceInput kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} autoComplete="address-level2" placeholder="Start typing your city" aria-label="City" invalid={!!errors.city}
                    onPick={(p) => { field.onChange(p.name); if (p.state) set("state", p.state); if (countries.includes(p.country)) set("country", p.country); }} />
                )} />
              </Field>
              <FInput form={form} name="state" label="State / province" autoComplete="address-level1" required />
              <FInput form={form} name="pincode" label="PIN / postal code" autoComplete="postal-code" inputMode="numeric" required />
              <FSelect form={form} name="country" label="Country" autoComplete="country-name" options={countries.map((c) => ({ value: c, label: c }))} />
            </div>
            {termsAndSubmit}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          {student && step > 0 && <Button type="button" variant="outline" size="lg" onClick={() => setStep((s) => s - 1)}><ArrowLeft /> Back</Button>}
          {student && step < 2
            ? <Button type="button" size="lg" className="flex-1" onClick={() => void next()}>Continue <ArrowRight /></Button>
            : <Button type="submit" size="lg" className="flex-1" loading={pending}>Create account</Button>}
        </div>
      </form>
      <p className="text-center text-sm text-muted-foreground">Already have an account? <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link></p>
    </div>
  );
}

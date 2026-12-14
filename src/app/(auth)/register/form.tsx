"use client";
import Link from "next/link";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { ArrowLeft, ArrowRight, Building2, Check, GraduationCap, MailCheck, School } from "lucide-react";
import { toast } from "sonner";
import { registerSchema } from "@/lib/validation/auth";
import { cancelProviderSignupAction, registerAction } from "@/server/actions/auth";
import { ProviderIcon, PROVIDER_NAME, type ProviderId } from "@/components/auth/provider-buttons";
import { useProviderPopup, type ConnectedAccount } from "@/components/auth/provider-popup";
import { useActionForm, FInput, FCheckbox, FSelect, Field } from "@/components/app/form";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmailCodeInput, EmailCodePanel, useEmailCode } from "./email-code";
import { GoogleConnected, SignUpChoice } from "./google-connect";

const TYPES = [
  { value: "STUDENT", label: "Student", icon: GraduationCap, desc: "Find jobs & internships" },
  { value: "COMPANY", label: "Employer", icon: Building2, desc: "Hire talent" },
  { value: "COLLEGE", label: "College", icon: School, desc: "Manage placements" },
] as const;
const TITLE = { STUDENT: "student", COMPANY: "employer", COLLEGE: "college" } as const;
const LOGIN_AS = { STUDENT: "student", COMPANY: "company", COLLEGE: "college" } as const;

/**
 * Sign-up runs in steps; each step's fields are checked before moving on. Students fill in personal,
 * academic and address details; employers and colleges one set of details. When Google sign-in is
 * set up on this server, they first choose between Google and creating the account manually.
 */
type Step = { id: "details" | "academic" | "address"; label: string; title: string; fields: readonly string[] };
const STUDENT_STEPS: Step[] = [
  { id: "details", label: "Personal", title: "Personal details", fields: ["name", "email", "emailProof", "phone", "password", "dateOfBirth", "gender"] },
  { id: "academic", label: "Academic", title: "Academic details", fields: ["collegeId", "collegeName", "university", "collegeCity", "degree", "branch", "graduationYear", "rollNumber"] },
  { id: "address", label: "Address", title: "Your address", fields: ["addressLine", "city", "state", "pincode", "country", "acceptTerms"] },
];
const ORG_STEPS: Step[] = [
  { id: "details", label: "Details", title: "Your details", fields: ["name", "orgName", "email", "emailProof", "password", "acceptTerms"] },
];

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"].map((g) => ({ value: g, label: g }));

type College = { id: string; name: string; city: string | null; state: string | null; country: string | null; universityAffiliation: string | null };

/** A Google / Microsoft account the student is signing up with (instead of a password). */
type ProviderAccount = { provider: ProviderId; email: string | null; emailVerified: boolean; name: string | null };

export function RegisterForm({ initialType, locked, colleges, countries, degrees, branches, years, partnerOnly, providers, providerAccount: account, emailCode, error }: {
  initialType: "STUDENT" | "COMPANY" | "COLLEGE";
  /** The visitor came for one kind of account (e.g. from the student sign-in): no choice of account type. */
  locked?: boolean;
  colleges: College[]; countries: string[]; degrees: string[]; branches: string[]; years: number[]; partnerOnly: boolean;
  providers: ProviderId[]; providerAccount: ProviderAccount | null;
  /** Confirm the email with a 6-digit code on the form (local sign-in; Supabase sends its own link). */
  emailCode: boolean; error?: string;
}) {
  const router = useRouter();
  const [done, setDone] = React.useState<{ email: string; devVerifyUrl: string | null } | null>(null);
  const [step, setStep] = React.useState(0);
  const canUseGoogle = providers.includes("google");
  // Signing up with Microsoft (from the sign-in page): no choice to make, and no password.
  const passwordless = !!account && account.provider !== "google";
  const { form, onSubmit, pending } = useActionForm(registerSchema, registerAction, {
    defaultValues: account
      ? { accountType: initialType, name: account.name ?? "", email: account.email ?? "", ...(passwordless ? { withProvider: true } : { password: "" }), orgName: "", country: "India" }
      : { accountType: initialType, name: "", email: "", password: "", orgName: "", country: "India" },
    // The email was confirmed on the form (code, or Google / Microsoft): straight in. Otherwise (Supabase): check your inbox.
    onSuccess: (d) => (d.redirectTo ? router.push(d.redirectTo) : setDone(d)),
    refresh: false,
  });
  const [leaving, startLeaving] = React.useTransition();
  const useOtherMethod = () => startLeaving(async () => {
    const r = await cancelProviderSignupAction();
    if (r.ok) window.location.reload(); else toast.error(r.error);
  });
  const type = form.watch("accountType");
  const collegeId = form.watch("collegeId");
  const student = type === "STUDENT";
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const ec = useEmailCode(form);

  const steps = student ? STUDENT_STEPS : ORG_STEPS;
  const current = steps[step]!;
  const last = step === steps.length - 1;

  // The first question: continue with Google, or create the account manually (Google is then never
  // asked for). Already answered when the sign-up started from "Continue with Google" on the sign-in page.
  const [method, setMethod] = React.useState<"google" | "manual" | null>(account?.provider === "google" ? "google" : null);
  const choosing = canUseGoogle && !passwordless && !method;
  // The Google account, connected in a popup. It is linked when the Logixa account is created.
  const [google, setGoogle] = React.useState<ConnectedAccount | null>(account?.provider === "google" ? account : null);
  const [googleError, setGoogleError] = React.useState<string | null>(null);
  // The provider account that confirmed the email. Without one it's confirmed with a 6-digit code.
  const [confirmedBy, setConfirmedBy] = React.useState<ConnectedAccount | null>(account?.emailVerified ? account : null);
  const resetEmailCode = ec.reset;
  const connectGoogle = (a: ConnectedAccount) => {
    if (method === "manual") return; // a late answer, after they chose to go on without Google
    setGoogle(a); setGoogleError(null); setMethod("google"); resetEmailCode();
    form.setValue("manual", false);
    if (a.name && !form.getValues("name")) form.setValue("name", a.name);
    if (a.email) form.setValue("email", a.email);
    setConfirmedBy(a.email && a.emailVerified ? a : null);
    form.clearErrors(["name", "email", "emailProof"]);
  };
  const typed = form.formState.isDirty;
  const popup = useProviderPopup({
    onConnected: connectGoogle,
    onError: setGoogleError,
    // Opening Google on this page instead would lose what's typed.
    onBlocked: typed ? () => setGoogleError("Your browser blocked the Google window. Allow pop-ups for this site, then try again.") : undefined,
  });
  const openGoogle = () => { setGoogleError(null); popup.open("google", `/auth/oauth/google?intent=register&type=${type}`); };
  const chooseGoogle = () => { if (google) setMethod("google"); else openGoogle(); };
  const chooseManual = () => {
    setMethod("manual"); setGoogleError(null);
    form.setValue("manual", true); // the server then ignores a Google account still waiting in the cookie
    if (google) { setGoogle(null); setConfirmedBy(null); void cancelProviderSignupAction(); }
  };

  // Email confirmation by code, unless Google / Microsoft already confirmed the address.
  const needCode = emailCode && !confirmedBy;
  const proofRefused = errors.emailProof?.message;
  React.useEffect(() => { if (proofRefused) resetEmailCode(); }, [proofRefused, resetEmailCode]); // e.g. confirmed hours ago: confirm again

  // An error the server (or the final check) found on an earlier step: go back to it.
  const errorKeys = Object.keys(errors).join(",");
  React.useEffect(() => {
    if (!last || !errorKeys) return;
    const first = steps.findIndex((s) => s.fields.some((f) => errorKeys.split(",").includes(f)));
    if (first !== -1 && first < step) setStep(first);
  }, [errorKeys, last, step, steps]);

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
    const ok = await form.trigger(current.fields as never);
    const confirmed = step !== 0 || !needCode || ec.check({ focus: ok });
    if (ok && confirmed) setStep(step + 1);
    else if (!ok) {
      const first = current.fields.find((f) => (form.formState.errors as Record<string, unknown>)[f]);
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
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{locked ? `Create your ${TITLE[type]} account` : "Create your account"}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {choosing ? (locked ? "Choose how you want to sign up" : "Choose how you'll use Logixa and how you want to sign up")
            : steps.length > 1 ? `Step ${step + 1} of ${steps.length} · ${current.title}`
            : locked ? TYPES.find((t) => t.value === type)!.desc : "Choose how you'll use Logixa"}
        </p>
      </div>
      {error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/[0.06] p-3.5 text-sm text-destructive">{error}</div>}

      <form
        onSubmit={(e) => {
          if (choosing) { e.preventDefault(); return; }
          if (!last) { e.preventDefault(); void next(); return; }
          if (needCode && !ec.check({ focus: step === 0 })) { // on a later step, the error takes them back to the email
            e.preventDefault();
            if (steps.length === 1) void form.trigger().then(() => ec.check({ focus: false })); // show the other missing fields too
            return;
          }
          void onSubmit(e);
        }}
        className="space-y-5"
        noValidate
      >
        {!locked && step === 0 && (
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

        {choosing && <SignUpChoice onGoogle={chooseGoogle} onManual={chooseManual} busy={!!popup.busy} error={googleError} />}

        {!choosing && steps.length > 1 && (
          // Beside the photo panel (lg) the form is too narrow for every label, so only the current step has one.
          <ol className="flex items-center gap-2" aria-label="Sign-up steps">
            {steps.map((s, i) => (
              <li key={s.id} className="flex flex-1 items-center gap-2 last:flex-none">
                <button
                  type="button"
                  onClick={() => i < step && setStep(i)}
                  disabled={i > step}
                  aria-current={i === step ? "step" : undefined}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-2 rounded-full pl-1 text-sm font-medium transition-colors", i === step ? "pr-4 max-[359px]:pr-1" : "pr-1 sm:pr-4 lg:pr-1 xl:pr-4",
                    i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-brand-teal/10 text-brand-teal hover:bg-brand-teal/15" : "bg-muted text-muted-foreground",
                  )}
                >
                  <span className={cn("flex h-8 w-8 items-center justify-center rounded-full text-xs", i === step ? "bg-card text-primary" : i < step ? "bg-brand-teal text-white" : "bg-card")}>
                    {i < step ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className={i === step ? "max-[359px]:sr-only" : "hidden sm:inline lg:hidden xl:inline"}>{s.label}</span>
                </button>
                {i < steps.length - 1 && <span aria-hidden="true" className={cn("h-0.5 flex-1 rounded-full", i < step ? "bg-brand-teal/50" : "bg-border")} />}
              </li>
            ))}
          </ol>
        )}

        {/* ── Step 1: personal details (employers and colleges: all of their details) ── */}
        {!choosing && current.id === "details" && (
          <div className="space-y-4">
            {google && <GoogleConnected account={google} onChange={openGoogle} busy={!!popup.busy} />}
            {google && googleError && <p role="alert" className="-mt-2 text-xs text-destructive">{googleError}</p>}
            {account && passwordless && (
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
                  readOnly={!!confirmedBy} hint={confirmedBy ? `Confirmed by ${PROVIDER_NAME[confirmedBy.provider]}` : undefined} />}
              {/* Under the email on phones; under the email + mobile row on wider screens */}
              {needCode && <EmailCodePanel ec={ec} className={cn(student && "sm:order-last sm:col-span-2")} />}
              {student && <FInput form={form} name="phone" label="Mobile number" type="tel" autoComplete="tel" placeholder="97412 35680" hint="Verified with a one-time code" required />}
            </div>
            {!passwordless && <FInput form={form} name="password" label="Password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" required />}
            {student && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FInput form={form} name="dateOfBirth" label="Date of birth" type="date" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} />
                <FSelect form={form} name="gender" label="Gender" placeholder="Select" options={GENDERS} />
              </div>
            )}
            {!student && termsAndSubmit}
          </div>
        )}

        {/* ── Academic ── */}
        {current.id === "academic" && (
          <div className="space-y-4">
            <Field label="College / institution" required error={errors.collegeId?.message ?? errors.collegeName?.message}
              hint={partnerOnly ? "Registration is open to students of partner colleges." : "Search colleges worldwide by name or city. Not listed? Type its full name."}>
              <PlaceInput kind="college" value={collegeText || form.getValues("collegeName") || colleges.find((c) => c.id === collegeId)?.name || ""} onChange={typeCollege} onPick={pickCollege}
                extra={partners} remote={!partnerOnly} placeholder="e.g. PSG College of Technology" aria-label="College or institution" invalid={!!errors.collegeId} />
            </Field>
            {collegeId && <p className="-mt-2 flex items-center gap-1.5 text-xs font-medium text-brand-teal"><Check className="h-3.5 w-3.5" /> On Logixa: your college verifies you before you can join its campus drives.</p>}
            {/* Full width like the college field: university and place names are long. */}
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
            <div className="grid gap-4 sm:grid-cols-2">
              <FSelect form={form} name="degree" label="Degree / course" placeholder="Select" options={degrees.map((d) => ({ value: d, label: d }))} required />
              <FSelect form={form} name="branch" label="Branch / specialization" placeholder="Select" options={branches.map((b) => ({ value: b, label: b }))} required />
              <FSelect form={form} name="graduationYear" label="Graduation year" placeholder="Select" options={years.map((y) => ({ value: String(y), label: String(y) }))} required />
              <FInput form={form} name="rollNumber" label="Student ID / roll number" required={!!collegeId} hint={collegeId ? undefined : "As issued by your institution"} />
            </div>
          </div>
        )}

        {/* ── Address ── */}
        {current.id === "address" && (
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

        <div className={cn("flex items-center gap-3 pt-1", choosing && "hidden")}>
          {/* From the first step, back to the choice between Google and manual. */}
          {(step > 0 || method) && <Button type="button" variant="outline" size="lg" onClick={() => (step > 0 ? setStep(step - 1) : setMethod(null))}><ArrowLeft /> Back</Button>}
          {/* Separate keys: reusing one <button> would turn it into type="submit" while the Continue
              click that reached the last step is still being handled, so that click submitted the form and
              flagged every empty address field at once. */}
          {!last
            ? <Button key="continue" type="button" size="lg" className="flex-1" onClick={() => void next()}>Continue <ArrowRight /></Button>
            : <Button key="submit" type="submit" size="lg" className="flex-1" loading={pending}>Create account</Button>}
        </div>
      </form>
      <p className="text-center text-sm text-muted-foreground">Already have an account? <Link href={locked ? `/login?as=${LOGIN_AS[type]}` : "/login"} className="font-semibold text-primary hover:underline">Sign in</Link></p>
    </div>
  );
}

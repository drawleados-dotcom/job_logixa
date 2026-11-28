"use client";
import Link from "next/link";
import * as React from "react";
import { Building2, GraduationCap, School } from "lucide-react";
import { registerSchema } from "@/lib/validation/auth";
import { registerAction } from "@/server/actions/auth";
import { useActionForm, FInput, FCheckbox, FSelect, Field } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "STUDENT", label: "Student", icon: GraduationCap, desc: "Find jobs & internships" },
  { value: "COMPANY", label: "Employer", icon: Building2, desc: "Hire talent" },
  { value: "COLLEGE", label: "College", icon: School, desc: "Manage placements" },
] as const;

type College = { id: string; name: string; city: string | null; state: string | null };
const OTHER = "__other__";

export function RegisterForm({ initialType, colleges, degrees, branches, years, partnerOnly }: {
  initialType: "STUDENT" | "COMPANY" | "COLLEGE"; colleges: College[]; degrees: string[]; branches: string[]; years: number[]; partnerOnly: boolean;
}) {
  const [done, setDone] = React.useState<{ email: string; devVerifyUrl: string | null } | null>(null);
  const { form, onSubmit, pending } = useActionForm(registerSchema, registerAction, {
    defaultValues: { accountType: initialType, name: "", email: "", password: "", orgName: "", country: "India" },
    onSuccess: setDone,
    refresh: false,
  });
  const type = form.watch("accountType");
  const collegeId = form.watch("collegeId");

  // College / university: searchable select with an "not listed" escape hatch
  const [query, setQuery] = React.useState("");
  const [choice, setChoice] = React.useState("");
  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? colleges.filter((c) => `${c.name} ${c.city ?? ""} ${c.state ?? ""}`.toLowerCase().includes(q)) : colleges).slice(0, 50);
  }, [colleges, query]);
  const pickCollege = (v: string) => {
    setChoice(v);
    form.setValue("collegeId", v && v !== OTHER ? v : "", { shouldValidate: false });
    if (v !== OTHER) form.setValue("collegeName", "");
  };

  if (done)
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Check your inbox</h1>
        <p className="text-sm text-muted-foreground">We sent a verification link to <b>{done.email}</b>. Verify your email to sign in{type === "STUDENT" ? ", then confirm your mobile number with a one-time code" : ""}.</p>
        {done.devVerifyUrl && (
          <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
            <b>Development mode:</b> SMTP is not configured, so the email was written to the outbox instead of being sent.{" "}
            <a className="font-medium text-primary underline" href={done.devVerifyUrl}>Open the verification link</a>
          </div>
        )}
        <Button asChild variant="outline" className="w-full"><Link href="/login">Back to sign in</Link></Button>
      </div>
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Create your account</h1>
        <p className="text-sm text-muted-foreground">Choose how you&apos;ll use Logixa</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Account type">
          {TYPES.map((t) => (
            <button
              type="button"
              role="radio"
              aria-checked={type === t.value}
              key={t.value}
              onClick={() => form.setValue("accountType", t.value, { shouldValidate: false })}
              className={cn("flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-colors hover:border-primary", type === t.value && "border-primary bg-primary/5 ring-1 ring-primary")}
            >
              <t.icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium">{t.label}</span>
              <span className="text-[11px] text-muted-foreground">{t.desc}</span>
            </button>
          ))}
        </div>
        <FInput form={form} name="name" label="Full name" autoComplete="name" required />
        {type !== "STUDENT" && <FInput form={form} name="orgName" label={type === "COMPANY" ? "Registered company name" : "Institution name"} required />}
        <div className={cn("grid gap-4", type === "STUDENT" && "sm:grid-cols-2")}>
          <FInput form={form} name="email" label={type === "STUDENT" ? "Email" : "Work email"} type="email" autoComplete="email" required />
          {type === "STUDENT" && <FInput form={form} name="phone" label="Mobile number" type="tel" autoComplete="tel" placeholder="98765 43210" hint="Verified with a one-time code" required />}
        </div>
        <FInput form={form} name="password" label="Password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" required />

        {type === "STUDENT" && (
          <fieldset className="space-y-4 rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">Academic details</legend>
            <Field label="College / University" required error={form.formState.errors.collegeId?.message as string | undefined}
              hint={partnerOnly ? "Registration is open to students of partner colleges." : "Your college verifies you before you can join campus drives."}>
              <div className="space-y-2">
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or city…" aria-label="Search colleges" />
                <select className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={choice} onChange={(e) => pickCollege(e.target.value)} aria-label="College / University">
                  <option value="">Select your college</option>
                  {matches.map((c) => <option key={c.id} value={c.id}>{c.name}{c.city ? ` — ${c.city}` : ""}</option>)}
                  {!partnerOnly && <option value={OTHER}>My college isn&apos;t listed</option>}
                </select>
              </div>
            </Field>
            {choice === OTHER && <FInput form={form} name="collegeName" label="College / University name" required />}
            <div className="grid gap-4 sm:grid-cols-2">
              <FSelect form={form} name="degree" label="Degree / Course" placeholder="Select" options={degrees.map((d) => ({ value: d, label: d }))} required />
              <FSelect form={form} name="branch" label="Branch / Specialization" placeholder="Select" options={branches.map((b) => ({ value: b, label: b }))} required />
              <FSelect form={form} name="graduationYear" label="Graduation year" placeholder="Select" options={years.map((y) => ({ value: String(y), label: String(y) }))} required />
              <FInput form={form} name="rollNumber" label="Student ID / Roll number" required={!!collegeId} hint={collegeId ? undefined : "As issued by your institution"} />
            </div>
          </fieldset>
        )}
        {type === "STUDENT" && (
          <fieldset className="space-y-4 rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">Address</legend>
            <FInput form={form} name="addressLine" label="Address line" autoComplete="street-address" />
            <div className="grid gap-4 sm:grid-cols-3">
              <FInput form={form} name="city" label="City" autoComplete="address-level2" required />
              <FInput form={form} name="state" label="State" autoComplete="address-level1" required />
              <FInput form={form} name="pincode" label="PIN code" autoComplete="postal-code" inputMode="numeric" required />
            </div>
          </fieldset>
        )}
        <FCheckbox form={form} name="acceptTerms" label="I agree to the Terms of Service and Privacy Policy" />
        <p className="-mt-2 text-xs text-muted-foreground">Read the <Link href="/terms" className="underline" target="_blank">Terms</Link> and <Link href="/privacy" className="underline" target="_blank">Privacy Policy</Link>.</p>
        <Button type="submit" className="w-full" loading={pending}>Create account</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
    </div>
  );
}

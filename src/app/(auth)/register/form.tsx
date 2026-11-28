"use client";
import Link from "next/link";
import * as React from "react";
import { Building2, GraduationCap, School } from "lucide-react";
import { registerSchema } from "@/lib/validation/auth";
import { registerAction } from "@/server/actions/auth";
import { useActionForm, FInput, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "STUDENT", label: "Student", icon: GraduationCap, desc: "Find jobs & internships" },
  { value: "COMPANY", label: "Company", icon: Building2, desc: "Hire talent" },
  { value: "COLLEGE", label: "College", icon: School, desc: "Manage placements" },
] as const;

export function RegisterForm({ initialType }: { initialType: "STUDENT" | "COMPANY" | "COLLEGE" }) {
  const [done, setDone] = React.useState<{ email: string; devVerifyUrl: string | null } | null>(null);
  const { form, onSubmit, pending } = useActionForm(registerSchema, registerAction, {
    defaultValues: { accountType: initialType, name: "", email: "", password: "", orgName: "" },
    onSuccess: setDone,
    refresh: false,
  });
  const type = form.watch("accountType");

  if (done)
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Check your inbox</h1>
        <p className="text-sm text-muted-foreground">We sent a verification link to <b>{done.email}</b>. Verify your email to sign in.</p>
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
        <p className="text-sm text-muted-foreground">Choose how you&apos;ll use JOB OS</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => (
            <button
              type="button"
              key={t.value}
              onClick={() => form.setValue("accountType", t.value, { shouldValidate: true })}
              className={cn("flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-colors hover:border-primary", type === t.value && "border-primary bg-primary/5 ring-1 ring-primary")}
            >
              <t.icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium">{t.label}</span>
              <span className="text-[11px] text-muted-foreground">{t.desc}</span>
            </button>
          ))}
        </div>
        <FInput form={form} name="name" label="Full name" autoComplete="name" />
        {type !== "STUDENT" && <FInput form={form} name="orgName" label={type === "COMPANY" ? "Company name" : "Institution name"} />}
        <FInput form={form} name="email" label={type === "STUDENT" ? "Email" : "Work email"} type="email" autoComplete="email" />
        <FInput form={form} name="password" label="Password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" />
        <FCheckbox form={form} name="acceptTerms" label="I agree to the Terms of Service and Privacy Policy" />
        <Button type="submit" className="w-full" loading={pending}>Create account</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
    </div>
  );
}

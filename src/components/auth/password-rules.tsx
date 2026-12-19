"use client";
import { Check, Circle, X } from "lucide-react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { PASSWORD_RULES } from "@/lib/password-rules";
import { cn } from "@/lib/utils";

/** The password rules under a new-password field, each ticked off as it's met; unmet ones turn red once the field has an error. */
export function PasswordRules({ form, name = "password", className }: { form: UseFormReturn<any, any, any>; name?: string; className?: string }) {
  const value = String(useWatch({ control: form.control, name }) ?? "");
  const failed = !!form.formState.errors[name];
  return (
    <ul aria-label="Your password needs" className={cn("grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2", className)}>
      {PASSWORD_RULES.map((r) => {
        const met = r.test(value);
        const Icon = met ? Check : failed ? X : Circle;
        return (
          <li key={r.id} className={cn("flex items-center gap-1.5", met ? "font-medium text-brand-teal" : failed ? "text-destructive" : "text-muted-foreground")}>
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{r.label}<span className="sr-only">{met ? " (done)" : " (needed)"}</span>
          </li>
        );
      })}
    </ul>
  );
}

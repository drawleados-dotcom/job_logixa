"use client";
import { Controller, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { Field } from "@/components/app/form";
import { CompanyInput } from "@/components/app/company-input";

export function FCompany<T extends FieldValues>({ form, name, label, hint, required, className, placeholder }: {
  form: UseFormReturn<T>; name: Path<T>; label?: string; hint?: string; required?: boolean; className?: string; placeholder?: string;
}) {
  const error = (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      <Controller control={form.control} name={name} render={({ field }) => (
        <CompanyInput value={(field.value as string) ?? ""} onChange={field.onChange} onBlur={field.onBlur} invalid={!!error} placeholder={placeholder} aria-label={label} />
      )} />
    </Field>
  );
}

"use client";
import { Controller, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { Field } from "@/components/app/form";
import { DatePicker } from "@/components/app/date-picker";

export function FDate<T extends FieldValues>({ form, name, label, hint, required, className }: {
  form: UseFormReturn<T>; name: Path<T>; label?: string; hint?: string; required?: boolean; className?: string;
}) {
  const error = (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      <Controller control={form.control} name={name} render={({ field }) => (
        <DatePicker value={(field.value as string) ?? ""} onChange={field.onChange} label={label ?? "Choose date"} />
      )} />
    </Field>
  );
}

"use client";
import * as React from "react";
import { Controller, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Field } from "@/components/app/form";
import { NativeSelect } from "@/components/ui/input";

/** Branch / specialization: only those of the degree chosen in the same form; a branch that doesn't fit a newly chosen degree is cleared. */
export function BranchSelect<T extends FieldValues>({ form, branches, saved, disabled, className }: {
  form: UseFormReturn<T>;
  /** Branches by degree. */
  branches: Record<string, string[]>;
  /** What the student has saved: stays selectable with its degree even if it isn't in the list. */
  saved?: { degree?: string | null; branch?: string | null };
  disabled?: boolean; className?: string;
}) {
  const degree = String(form.watch("degree" as never) ?? "");
  const branch = String(form.watch("branch" as never) ?? "");
  const options = React.useMemo(() => {
    const list = branches[degree] ?? [];
    const keep = saved?.branch && degree === (saved.degree ?? "") ? saved.branch : null;
    return keep && !list.includes(keep) ? [keep, ...list] : list;
  }, [branches, degree, saved?.degree, saved?.branch]);
  const fits = !branch || options.includes(branch);
  React.useEffect(() => {
    if (!fits) form.setValue("branch" as never, "" as never, { shouldDirty: true });
  }, [fits, form]);
  const error = (form.formState.errors as Record<string, { message?: string } | undefined>).branch?.message;
  return (
    <Field label="Branch / specialization" required className={className} error={error}>
      <Controller control={form.control} name={"branch" as never} render={({ field }) => (
        <NativeSelect name={field.name} ref={field.ref} value={fits ? branch : ""} onChange={field.onChange} onBlur={field.onBlur} disabled={disabled || (!degree && !options.length)}>
          <option value="">{degree || options.length ? "Select" : "Select your degree first"}</option>
          {options.map((b) => <option key={b} value={b}>{b}</option>)}
        </NativeSelect>
      )} />
    </Field>
  );
}

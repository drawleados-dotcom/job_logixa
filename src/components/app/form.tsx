"use client";
import * as React from "react";
import { Controller, useForm, type DefaultValues, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action";
import { Label } from "@/components/ui/label";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { DatePicker } from "@/components/app/date-picker";
import { DateTimePicker } from "@/components/app/date-time-picker";
import { cn } from "@/lib/utils";
import "@/lib/validation/messages";

/**
 * React Hook Form + Zod on the client, the same Zod schema re-validated on the server.
 * Server field errors are mapped back onto the form.
 */
export function useActionForm<S extends z.ZodType<any, any, any>>(
  schema: S,
  action: (values: z.infer<S>) => Promise<ActionResult<any>>,
  opts: { defaultValues?: DefaultValues<z.input<S>>; successMessage?: string; onSuccess?: (data: any) => void; reset?: boolean; refresh?: boolean } = {},
) {
  const router = useRouter();
  const form = useForm<z.input<S>, any, z.infer<S>>({ resolver: zodResolver(schema as any) as any, defaultValues: opts.defaultValues });
  const [pending, startTransition] = React.useTransition();
  const onSubmit = form.handleSubmit((values) =>
    new Promise<void>((resolve) =>
      startTransition(async () => {
        const res = await action(values);
        if (res.ok) {
          const msg = res.message ?? res.data?.message ?? opts.successMessage;
          if (msg) toast.success(msg);
          if (opts.reset) form.reset();
          opts.onSuccess?.(res.data);
          if (opts.refresh !== false) router.refresh();
        } else {
          if (res.fieldErrors) for (const [k, v] of Object.entries(res.fieldErrors)) if (v?.[0]) form.setError(k as never, { message: v[0] });
          toast.error(res.error);
        }
        resolve();
      }),
    ),
  );
  return { form, onSubmit, pending };
}

export function Field({ label, error, hint, className, children, required }: { label?: string; error?: string; hint?: string; className?: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && <Label>{label}{required && <span className="text-destructive"> *</span>}</Label>}
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

type FP<T extends FieldValues = any> = { form: UseFormReturn<any, any, any>; name: Path<T> | (string & {}); label?: string; hint?: string; className?: string; required?: boolean };
const err = (form: UseFormReturn<any, any, any>, name: string) => {
  const e = name.split(".").reduce<any>((o, k) => o?.[k], form.formState.errors);
  return e?.message as string | undefined;
};

/**
 * `type="date"` is the themed date field and calendar, not the browser's.
 * `checkOnBlur`: shows what's wrong as soon as they leave the field, then rechecks on every key until it's right.
 */
export function FInput<T extends FieldValues>({ form, name, label, hint, className, required, checkOnBlur, ...rest }: FP<T> & { checkOnBlur?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "form">) {
  const error = err(form, name);
  if (rest.type === "date")
    return (
      <Field label={label} hint={hint} error={error} className={className} required={required}>
        <Controller control={form.control} name={name as string} render={({ field }) => (
          <DatePicker value={(field.value as string) ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} label={label}
            min={rest.min as string | undefined} max={rest.max as string | undefined} disabled={rest.disabled} invalid={!!error} />
        )} />
      </Field>
    );
  if (rest.type === "datetime-local")
    return (
      <Field label={label} hint={hint} error={error} className={className} required={required}>
        <Controller control={form.control} name={name as string} render={({ field }) => (
          <DateTimePicker value={(field.value as string) ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} label={label}
            min={rest.min as string | undefined} disabled={rest.disabled} invalid={!!error} />
        )} />
      </Field>
    );
  const field = form.register(name as string, {
    ...(rest.type === "number" ? { setValueAs: (v: unknown) => (v === "" || v == null ? undefined : Number(v)) } : {}),
    ...(checkOnBlur ? {
      onBlur: () => { if (form.getValues(name as string)) void form.trigger(name as string); },
      onChange: () => { if (error) void form.trigger(name as string); },
    } : {}),
  });
  const invalid = checkOnBlur && !!error;
  return (
    <Field label={label} hint={hint} error={error} className={className} required={required}>
      <Input {...rest} {...field} {...(invalid ? { "aria-invalid": true, className: "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15" } : {})} />
    </Field>
  );
}
export function FTextarea<T extends FieldValues>({ form, name, label, hint, className, required, ...rest }: FP<T> & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "form">) {
  return <Field label={label} hint={hint} error={err(form, name)} className={className} required={required}><Textarea {...rest} {...form.register(name as string)} /></Field>;
}
export function FSelect<T extends FieldValues>({ form, name, label, hint, className, required, options, placeholder, ...rest }: FP<T> & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "form"> & { options: { value: string; label: string }[]; placeholder?: string }) {
  const registered = form.register(name as string);
  const initialValue = form.getValues(name as string);
  return (
    <Field label={label} hint={hint} error={err(form, name)} className={className} required={required}>
      <NativeSelect {...rest} {...registered} defaultValue={String(initialValue ?? (placeholder === undefined ? options[0]?.value ?? "" : ""))}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
    </Field>
  );
}
export function FCheckbox<T extends FieldValues>({ form, name, label, hint, className }: FP<T>) {
  return (
    <div className={cn("space-y-1", className)}>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" {...form.register(name as string)} />{label}</label>
      {err(form, name) ? <p className="text-xs text-destructive">{err(form, name)}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

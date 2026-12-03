"use client";
import * as React from "react";
import { Controller, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { Field } from "@/components/app/form";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";

/** "Remote" offered as a location (job locations, offers, job filters). */
export const REMOTE_PLACE: PlaceOption = { name: "Remote", city: null, state: null, country: "Work from anywhere", cc: "", label: "Remote", badge: "Any location" };

/**
 * A location field with suggestions from the world city list; anything typed is still accepted.
 * Picking a city can also fill the form's state and country fields.
 */
export function FPlace<T extends FieldValues>({ form, name, label, hint, required, className, placeholder = "Start typing a city", remoteOption, store = "name", fill }: {
  form: UseFormReturn<T>; name: Path<T>; label?: string; hint?: string; required?: boolean; className?: string; placeholder?: string;
  /** List "Remote" first (jobs, offers). */
  remoteOption?: boolean;
  /** What a picked city saves: its name ("Chennai") or its full label ("Chennai, Tamil Nadu, India"). */
  store?: "name" | "label";
  /** Fields that a picked city's state and country fill in. */
  fill?: { state?: Path<T>; country?: Path<T> };
}) {
  const error = (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      <Controller control={form.control} name={name} render={({ field }) => (
        <PlaceInput ref={field.ref} kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} onBlur={field.onBlur} invalid={!!error}
          placeholder={placeholder} aria-label={label} extra={remoteOption ? [REMOTE_PLACE] : undefined}
          onPick={(c) => {
            const isCity = !!c.cc; // "Remote" has no country
            field.onChange(store === "label" && isCity ? c.label : c.name);
            if (isCity && fill?.state && c.state) form.setValue(fill.state, c.state as never, { shouldDirty: true });
            if (isCity && fill?.country) form.setValue(fill.country, c.country as never, { shouldDirty: true });
          }} />
      )} />
    </Field>
  );
}

/** The Location filter on the public job lists: a plain GET field (name="location") with suggestions. */
export function LocationFilter({ defaultValue, label = "Location" }: { defaultValue?: string; label?: string }) {
  const [value, setValue] = React.useState(defaultValue ?? "");
  return (
    <div className="flex min-w-[150px] flex-1 flex-col gap-1.5 text-xs font-medium text-muted-foreground">
      <span className="pl-1">{label}</span>
      <PlaceInput kind="city" name="location" value={value} onChange={setValue} extra={[REMOTE_PLACE]} placeholder="City or Remote" aria-label={label}
        className="h-10 rounded-full border-transparent bg-muted text-sm text-foreground hover:border-border focus:bg-card" />
    </div>
  );
}

"use client";
import * as React from "react";
import Link from "next/link";
import { Controller } from "react-hook-form";
import { ArrowRight, Check, Plus, Sparkles, X } from "lucide-react";
import { preferencesSchema } from "@/lib/validation/student";
import { updatePreferencesAction } from "@/server/actions/student";
import { useActionForm, Field, FInput, FSelect } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { inputClass } from "@/components/ui/input";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";
import { cn } from "@/lib/utils";

export type Prefs = {
  preferredRoles: string[]; preferredLocations: string[]; skills: string[]; preferredWorkModes: string[]; preferredJobTypes: string[];
  totalExperienceYears: number; expectedSalaryMin: number | null; expectedSalaryMax: number | null; availability: string | null; availableFrom: string | null;
};
type Suggestions = { roles: string[]; locations: string[]; skills: string[] };

const WORK_MODES = [{ value: "ONSITE", label: "On-site" }, { value: "HYBRID", label: "Hybrid" }, { value: "REMOTE", label: "Remote" }];
const JOB_TYPES = [{ value: "FULL_TIME", label: "Full-time" }, { value: "INTERNSHIP", label: "Internship" }, { value: "PART_TIME", label: "Part-time" }, { value: "CONTRACT", label: "Contract" }];
const LAKH = 100_000;
const LPA_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20, 25, 30, 35, 40, 50, 60, 75, 100];

const lpa = (rupees: number) => (rupees >= 100 * LAKH ? `₹${+(rupees / (100 * LAKH)).toFixed(2)} Cr` : `₹${+(rupees / LAKH).toFixed(2)} LPA`);
/** Salary steps in lakhs per annum (stored as ₹/year), plus the saved value when it is not a step. */
function salaryOptions(saved: number | null) {
  const values = LPA_STEPS.map((l) => l * LAKH);
  if (saved != null && !values.includes(saved)) values.push(saved);
  return values.sort((a, b) => a - b).map((v) => ({ value: String(v), label: lpa(v) }));
}
function experienceOptions(saved: number) {
  const values = Array.from({ length: 21 }, (_, i) => i);
  if (!values.includes(saved)) values.push(saved);
  return values.sort((a, b) => a - b).map((v) => ({ value: String(v), label: v === 0 ? "Fresher (no experience)" : `${v} year${v === 1 ? "" : "s"}` }));
}

const REMOTE: PlaceOption = { name: "Remote", city: null, state: null, country: "Work from anywhere", cc: "", label: "Remote", badge: "Any location" };

/**
 * Free-text tags: Enter or comma adds one, Backspace on an empty box removes the last; suggestions add with a click.
 * `cities`: the box searches every city in the world (and "Remote"); picking one adds it.
 */
function TagInput({ value, onChange, label, placeholder, suggestions = [], max = 20, cities }: { value: string[]; onChange: (v: string[]) => void; label: string; placeholder: string; suggestions?: string[]; max?: number; cities?: boolean }) {
  const [text, setText] = React.useState("");
  const input = React.useRef<HTMLInputElement>(null);
  const has = (s: string) => value.some((v) => v.toLowerCase() === s.toLowerCase());
  function add(raw: string) {
    const next = [...value];
    for (const s of raw.split(",").map((x) => x.trim()).filter(Boolean)) if (!next.some((v) => v.toLowerCase() === s.toLowerCase()) && next.length < max) next.push(s);
    onChange(next);
    setText("");
  }
  const open = suggestions.filter((s) => !has(s));
  const chips = value.map((v) => (
    <span key={v} className="inline-flex items-center gap-1 rounded-full bg-primary/[0.08] py-1 pl-3 pr-1 text-xs font-medium text-primary">
      {v}
      <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} className="rounded-full p-0.5 hover:bg-primary/15">
        <X className="h-3 w-3" />
      </button>
    </span>
  ));
  const popular = open.length > 0 && value.length < max && (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Popular in open jobs:</span>
      {open.map((s) => (
        <button key={s} type="button" onClick={() => add(s)} className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-brand-teal hover:text-brand-teal">
          <Plus className="h-3 w-3" />{s}
        </button>
      ))}
    </div>
  );
  if (cities)
    return (
      <div>
        {value.length > 0 && <div className="mb-2.5 flex flex-wrap gap-1.5">{chips}</div>}
        <PlaceInput
          kind="city"
          value={text}
          onChange={setText}
          onPick={(c) => add(c.name)}
          extra={has("Remote") ? [] : [REMOTE]}
          aria-label={label}
          placeholder={value.length ? "Add another city…" : placeholder}
          disabled={value.length >= max}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); if (text.trim()) add(text); }
            else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
          }}
        />
        {popular}
      </div>
    );
  return (
    <div>
      <div className={cn(inputClass, "h-auto min-h-11 cursor-text flex-wrap items-center gap-1.5 py-1.5 focus-within:border-ring focus-within:ring-4 focus-within:ring-ring/15")} onClick={() => input.current?.focus()}>
        {chips}
        <input
          ref={input}
          value={text}
          aria-label={label}
          placeholder={value.length ? "Add more…" : placeholder}
          disabled={value.length >= max}
          onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); if (text.trim()) add(text); }
            else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => text.trim() && add(text)}
          className="h-7 min-w-[10rem] flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {popular}
    </div>
  );
}

/** Pick any number of options; each is a toggle button. */
function Choices({ value, onChange, options, label }: { value: string[]; onChange: (v: string[]) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on ? "border-brand-teal bg-brand-teal text-white font-medium" : "bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            {on && <Check className="h-4 w-4" />}{o.label}
          </button>
        );
      })}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export function PreferencesForm({ prefs: p, suggestions, matching }: { prefs: Prefs; suggestions: Suggestions; matching: number | null }) {
  const { form, onSubmit, pending } = useActionForm(preferencesSchema, updatePreferencesAction, {
    defaultValues: {
      preferredRoles: p.preferredRoles, preferredLocations: p.preferredLocations, skills: p.skills,
      preferredWorkModes: p.preferredWorkModes, preferredJobTypes: p.preferredJobTypes,
      totalExperienceYears: String(p.totalExperienceYears), expectedSalaryMin: p.expectedSalaryMin == null ? "" : String(p.expectedSalaryMin),
      expectedSalaryMax: p.expectedSalaryMax == null ? "" : String(p.expectedSalaryMax), availability: p.availability ?? "", availableFrom: p.availableFrom?.slice(0, 10) ?? "",
    } as never,
  });
  const err = (name: string) => (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;
  const tags = (name: "preferredRoles" | "preferredLocations" | "skills", label: string, placeholder: string, options: string[]) => (
    <Controller control={form.control} name={name as never} render={({ field }) => (
      <TagInput value={(field.value as string[]) ?? []} onChange={field.onChange} label={label} placeholder={placeholder} suggestions={options} cities={name === "preferredLocations"} />
    )} />
  );
  const choices = (name: "preferredWorkModes" | "preferredJobTypes", label: string, options: { value: string; label: string }[]) => (
    <Controller control={form.control} name={name as never} render={({ field }) => (
      <Choices value={(field.value as string[]) ?? []} onChange={field.onChange} label={label} options={options} />
    )} />
  );
  const availability: unknown = form.watch("availability" as never);

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-6">
        <Section title="What you're looking for" description="Find Jobs shows jobs in these roles; other roles count as not eligible. Add every role you'd take.">
          <Field label="Job roles" error={err("preferredRoles")}>{tags("preferredRoles", "Job roles", "e.g. Software Engineer, Data Analyst", suggestions.roles)}</Field>
          <Field label="Job types" error={err("preferredJobTypes")} hint="The types you pick rank higher. Leave all off if you have no preference.">{choices("preferredJobTypes", "Job types", JOB_TYPES)}</Field>
          <Field label="Work mode" error={err("preferredWorkModes")} hint="The modes you pick rank higher. Leave all off if you have no preference.">{choices("preferredWorkModes", "Work mode", WORK_MODES)}</Field>
        </Section>

        <Section title="Where you want to work" description="A remote job counts as being in any location.">
          <Field label="Locations" error={err("preferredLocations")}>{tags("preferredLocations", "Locations", "Search any city in the world, or Remote", suggestions.locations)}</Field>
        </Section>

        <Section title="Skills and experience" description="The more of a job's skills you have, the higher its match rate. You're eligible for jobs above a 50% match.">
          <Field label="Skills" error={err("skills")} hint="The same skills as in My Profile, where you can set how good you are at each.">
            {tags("skills", "Skills", "e.g. React, SQL, Python", suggestions.skills)}
          </Field>
          <FSelect form={form} name="totalExperienceYears" label="Years of experience" options={experienceOptions(p.totalExperienceYears)} className="max-w-xs" hint="Jobs that need more experience than this are left out." />
        </Section>

        <Section title="Salary and availability" description="Jobs paying less than your minimum rank lower; jobs that don't state a salary aren't affected.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FSelect form={form} name="expectedSalaryMin" label="Expected salary – minimum (per year)" placeholder="No minimum" options={salaryOptions(p.expectedSalaryMin)} />
            <FSelect form={form} name="expectedSalaryMax" label="Expected salary – maximum (per year)" placeholder="No maximum" options={salaryOptions(p.expectedSalaryMax)} />
            <FSelect form={form} name="availability" label="Available to join" placeholder="Select" options={[{ value: "IMMEDIATE", label: "Immediately" }, { value: "AFTER_GRADUATION", label: "After graduation" }, { value: "NOTICE_PERIOD", label: "After notice period" }, { value: "FROM_DATE", label: "From a date" }]} />
            {availability === "FROM_DATE" && <FInput form={form} name="availableFrom" label="Available from" type="date" />}
          </div>
        </Section>

        <Button type="submit" loading={pending}>Save preferences</Button>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardContent className="space-y-3 p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary"><Sparkles className="h-4 w-4" /></div>
            {matching == null ? (
              <>
                <h2 className="font-semibold">Get jobs picked for you</h2>
                <p className="text-sm text-muted-foreground">Add a role, location or a few skills and save. Find Jobs will then show the jobs that fit you first.</p>
              </>
            ) : (
              <>
                <h2 className="font-semibold"><span className="text-2xl">{matching}</span> open job{matching === 1 ? "" : "s"} match your preferences</h2>
                <p className="text-sm text-muted-foreground">Recommended for you on Find Jobs, best matches first. Save after changing anything to update it.</p>
                <Button asChild variant="outline" className="w-full"><Link href="/student/jobs?view=recommended">See recommended jobs <ArrowRight /></Link></Button>
              </>
            )}
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}

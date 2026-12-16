"use client";
import * as React from "react";
import { useFieldArray } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { skillsSchema, SKILL_LEVELS } from "@/lib/validation/student";
import { updateSkillsAction } from "@/server/actions/student";
import { useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCloseDialog, useGuided } from "./edit-dialog";
import { SkillPicker } from "./skill-picker";

type Skill = { name: string; level: string; category: string };

/** Technical skills and tools, picked one by one from a dropdown, each with a proficiency level. */
export function SkillsEditor({ skills, legacy }: { skills: Skill[]; legacy: string[] }) {
  const guided = useGuided();
  const initial = skills.length ? skills : legacy.map((name) => ({ name, level: "INTERMEDIATE", category: "TECHNICAL" }));
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(skillsSchema, updateSkillsAction, { defaultValues: { skills: initial } as never, onSuccess: close });
  const rows = useFieldArray({ control: form.control, name: "skills" as never });
  const fields = rows.fields as unknown as (Skill & { id: string })[];
  // Controlled: the themed select doesn't pick up a registered field's saved value by itself.
  const select = (i: number, key: "level" | "category") => {
    const name = `skills.${i}.${key}` as never;
    return { value: String(form.watch(name) ?? ""), onChange: (e: React.ChangeEvent<HTMLSelectElement>) => form.setValue(name, e.target.value as never, { shouldDirty: true }) };
  };
  const [query, setQuery] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const pickerId = React.useId();
  // Text left in the box would be lost on saving, and a first save needs a skill.
  const problem = query.trim() ? `“${query.trim()}” isn't added yet. Pick it from the list or clear the box.`
    : !fields.length && !initial.length ? "Pick at least one skill from the list." : undefined;
  const error = tried ? problem : undefined;

  return (
    // Tall enough for the open dropdown, so it isn't cut off when there are few skills.
    <form
      onSubmit={(e) => {
        if (problem) { e.preventDefault(); setTried(true); return; }
        return onSubmit(e);
      }}
      className="flex min-h-[22rem] flex-col gap-3" noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor={pickerId}>Add a skill</Label>
        <SkillPicker id={pickerId} chosen={fields.map((f) => f.name)} query={query} error={error}
          onQueryChange={(q) => { setQuery(q); setTried(false); }}
          onAdd={(s) => rows.append({ name: s.name, level: "INTERMEDIATE", category: s.category } as never, { shouldFocus: false })} />
        {error && <p id={`${pickerId}-error`} className="text-xs text-destructive">{error}</p>}
      </div>
      {fields.length === 0 ? <p className="text-sm text-muted-foreground">No skills added yet. Choose them one by one from the list.</p> : (
        <div className="hidden grid-cols-[1fr_150px_150px_40px] gap-2 text-xs font-medium text-muted-foreground md:grid"><span>Skill / tool</span><span>Proficiency</span><span>Type</span><span /></div>
      )}
      {fields.map((f, i) => (
        <div key={f.id} className="grid grid-cols-[1fr_1fr_40px] items-center gap-2 md:grid-cols-[1fr_150px_150px_40px]">
          <span className="col-span-3 truncate text-sm font-medium md:col-span-1">{f.name}</span>
          <NativeSelect aria-label={`${f.name} proficiency`} {...select(i, "level")}>{SKILL_LEVELS.map((l) => <option key={l} value={l}>{l.charAt(0) + l.slice(1).toLowerCase()}</option>)}</NativeSelect>
          <NativeSelect aria-label={`${f.name} type`} {...select(i, "category")}><option value="TECHNICAL">Technical skill</option><option value="TOOL">Tool</option></NativeSelect>
          <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => rows.remove(i)}><Trash2 /></Button>
        </div>
      ))}
      {(form.formState.errors as any).skills && <p className="text-xs text-destructive">Check your skills: up to 60, each with a name</p>}
      <div className="mt-auto pt-2"><Button type="submit" size="sm" loading={pending}>{guided ? "Save & continue" : "Save skills"}</Button></div>
    </form>
  );
}

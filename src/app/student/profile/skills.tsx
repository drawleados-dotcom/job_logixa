"use client";
import * as React from "react";
import { useFieldArray } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { skillsSchema, SKILL_LEVELS } from "@/lib/validation/student";
import { updateSkillsAction } from "@/server/actions/student";
import { useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { useCloseDialog, useGuided } from "./edit-dialog";

type Skill = { name: string; level: string; category: string };

/** Technical skills and tools, each with a proficiency level. */
export function SkillsEditor({ skills, legacy }: { skills: Skill[]; legacy: string[] }) {
  const guided = useGuided();
  const initial = skills.length ? skills : legacy.map((name) => ({ name, level: "INTERMEDIATE", category: "TECHNICAL" }));
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(skillsSchema, updateSkillsAction, { defaultValues: { skills: initial.length ? initial : [{ name: "", level: "INTERMEDIATE", category: "TECHNICAL" }] } as never, onSuccess: close });
  const rows = useFieldArray({ control: form.control, name: "skills" as never });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <div className="hidden grid-cols-[1fr_150px_130px_40px] gap-2 text-xs font-medium text-muted-foreground md:grid"><span>Skill / tool</span><span>Proficiency</span><span>Type</span><span /></div>
      {rows.fields.map((f, i) => (
        <div key={f.id} className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_150px_130px_40px]">
          <Input placeholder="e.g. React" aria-label="Skill name" className="col-span-2 md:col-span-1" {...form.register(`skills.${i}.name` as never)} />
          <NativeSelect aria-label="Proficiency" {...form.register(`skills.${i}.level` as never)} value={form.watch(`skills.${i}.level` as `skills.${number}.level`)}>{SKILL_LEVELS.map((l) => <option key={l} value={l}>{l.charAt(0) + l.slice(1).toLowerCase()}</option>)}</NativeSelect>
          <NativeSelect aria-label="Type" {...form.register(`skills.${i}.category` as never)} value={form.watch(`skills.${i}.category` as `skills.${number}.category`)}><option value="TECHNICAL">Technical skill</option><option value="TOOL">Tool</option></NativeSelect>
          <Button type="button" size="icon" variant="ghost" aria-label="Remove skill" onClick={() => rows.remove(i)}><Trash2 /></Button>
        </div>
      ))}
      {(form.formState.errors as any).skills && <p className="text-xs text-destructive">Check the skill names</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => rows.append({ name: "", level: "INTERMEDIATE", category: "TECHNICAL" } as never)}><Plus /> Add skill</Button>
        <Button type="submit" size="sm" loading={pending}>{guided ? "Save & continue" : "Save skills"}</Button>
      </div>
    </form>
  );
}

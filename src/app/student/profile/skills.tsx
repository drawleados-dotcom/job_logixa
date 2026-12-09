"use client";
import * as React from "react";
import { useFieldArray } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { codingProfilesSchema, skillsSchema, CODING_PLATFORMS, SKILL_LEVELS } from "@/lib/validation/student";
import { updateCodingProfilesAction, updateSkillsAction } from "@/server/actions/student";
import { useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { useCloseDialog } from "./edit-dialog";

type Skill = { name: string; level: string; category: string };
type Coding = { platform: string; handle: string; url: string | null; rating: number | null };

/** Technical skills and tools, each with a proficiency level. */
export function SkillsEditor({ skills, legacy }: { skills: Skill[]; legacy: string[] }) {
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
          <NativeSelect aria-label="Proficiency" {...form.register(`skills.${i}.level` as never)}>{SKILL_LEVELS.map((l) => <option key={l} value={l}>{l.charAt(0) + l.slice(1).toLowerCase()}</option>)}</NativeSelect>
          <NativeSelect aria-label="Type" {...form.register(`skills.${i}.category` as never)}><option value="TECHNICAL">Technical skill</option><option value="TOOL">Tool</option></NativeSelect>
          <Button type="button" size="icon" variant="ghost" aria-label="Remove skill" onClick={() => rows.remove(i)}><Trash2 /></Button>
        </div>
      ))}
      {(form.formState.errors as any).skills && <p className="text-xs text-destructive">Check the skill names</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => rows.append({ name: "", level: "INTERMEDIATE", category: "TECHNICAL" } as never)}><Plus /> Add skill</Button>
        <Button type="submit" size="sm" loading={pending}>Save skills</Button>
      </div>
    </form>
  );
}

/** Competitive-programming and practice profiles (LeetCode, Codeforces, …). */
export function CodingProfilesEditor({ profiles }: { profiles: Coding[] }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(codingProfilesSchema, updateCodingProfilesAction, {
    defaultValues: { profiles: profiles.length ? profiles.map((p) => ({ platform: p.platform, handle: p.handle, url: p.url ?? "", rating: p.rating ?? "" })) : [{ platform: "LeetCode", handle: "", url: "", rating: "" }] } as never,
    onSuccess: close,
  });
  const rows = useFieldArray({ control: form.control, name: "profiles" as never });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      {rows.fields.length === 0 && <p className="text-sm text-muted-foreground">Add your LeetCode, Codeforces or other coding profiles so recruiters can see your problem-solving record.</p>}
      {rows.fields.map((f, i) => (
        <div key={f.id} className="grid grid-cols-2 gap-2 md:grid-cols-[150px_1fr_1.4fr_100px_40px]">
          <NativeSelect aria-label="Platform" {...form.register(`profiles.${i}.platform` as never)}>{CODING_PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}</NativeSelect>
          <Input placeholder="Username" aria-label="Username" {...form.register(`profiles.${i}.handle` as never)} />
          <Input placeholder="Profile URL (optional)" aria-label="Profile URL" className="col-span-2 md:col-span-1" {...form.register(`profiles.${i}.url` as never)} />
          <Input placeholder="Rating" aria-label="Rating" type="number" {...form.register(`profiles.${i}.rating` as never)} />
          <Button type="button" size="icon" variant="ghost" aria-label="Remove profile" onClick={() => rows.remove(i)}><Trash2 /></Button>
        </div>
      ))}
      {(form.formState.errors as any).profiles && <p className="text-xs text-destructive">Check the usernames and URLs</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => rows.append({ platform: "LeetCode", handle: "", url: "", rating: "" } as never)}><Plus /> Add profile</Button>
        <Button type="submit" size="sm" loading={pending}>Save coding profiles</Button>
      </div>
    </form>
  );
}

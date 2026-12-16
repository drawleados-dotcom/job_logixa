"use client";
import * as React from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import { findSkill, hasSkill, skillOptions, type SkillOption } from "@/lib/skill-options";

/**
 * Dropdown of skills (ARIA combobox): pick one and it is added, then the list is ready for the next.
 * Typing filters it; a skill that isn't listed can be added as typed.
 */
export function SkillPicker({ id, chosen, query, onQueryChange, onAdd, error }: {
  id: string; chosen: string[]; query: string; onQueryChange: (q: string) => void; onAdd: (skill: SkillOption) => void; error?: string;
}) {
  const listId = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);

  const text = query.trim();
  const added = !!text && hasSkill(chosen, text);
  const options: (SkillOption & { custom?: boolean })[] = skillOptions(query, chosen);
  if (text && !added && !findSkill(text)) options.push({ name: text, category: "TECHNICAL", custom: true });

  React.useEffect(() => { if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" }); }, [open, active, listId]);

  function pick(o: SkillOption) {
    onAdd({ name: o.name, category: o.category });
    onQueryChange("");
    setActive(-1);
  }

  return (
    <div className="relative">
      <input
        ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined}
        autoComplete="off" maxLength={60} placeholder="Select or search a skill" value={query}
        onChange={(e) => { onQueryChange(e.target.value); setActive(-1); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => { setOpen(false); setActive(-1); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(options.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
          else if (e.key === "Enter") {
            // Never submits the form: adds the highlighted skill, or the best match for the typed text.
            e.preventDefault();
            const o = options[active] ?? (text && !added ? options[0] : undefined);
            if (o) pick(o);
          } else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); setActive(-1); }
        }}
        className={cn(inputClass, "pr-10", error && "border-destructive")}
      />
      <ChevronDown aria-hidden="true" onMouseDown={(e) => { e.preventDefault(); input.current?.focus(); setOpen((o) => !o); }}
        className={cn("absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 cursor-pointer text-muted-foreground transition-transform", open && "rotate-180")} />
      {open && (
        <ul id={listId} role="listbox" aria-label="Skills" onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-64 overflow-y-auto rounded-2xl border border-black/5 bg-popover p-1.5 shadow-2xl">
          {options.map((o, i) => (
            <li key={`${o.custom ? "+" : ""}${o.name}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onClick={() => pick(o)} onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm", i === active && "bg-muted")}>
              {o.custom && <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-teal" />}
              <span className="min-w-0 flex-1 truncate font-medium">{o.custom ? `Add “${o.name}”` : o.name}</span>
              {!o.custom && <span className="shrink-0 text-xs text-muted-foreground">{o.category === "TOOL" ? "Tool" : "Technical skill"}</span>}
            </li>
          ))}
          {options.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">{added ? "Already in your list" : "No more skills to show"}</li>}
        </ul>
      )}
    </div>
  );
}

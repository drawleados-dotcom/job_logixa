import type { Organization } from "@prisma/client";

/** Mission, culture, stories and programs, as students see them. Renders nothing that isn't filled in. */
export function CompanyStory({ org }: { org: Pick<Organization, "mission" | "culture" | "employeeStories" | "internshipPrograms"> }) {
  const heading = "mb-1.5 text-sm font-semibold";
  return (
    <>
      {org.mission && <section><h3 className={heading}>Mission & overview</h3><p className="whitespace-pre-line text-sm leading-relaxed">{org.mission}</p></section>}
      {org.culture && <section><h3 className={heading}>Culture & benefits</h3><p className="whitespace-pre-line text-sm leading-relaxed">{org.culture}</p></section>}
      {org.employeeStories.length > 0 && <section><h3 className={heading}>Employee stories</h3><ul className="grid gap-3 md:grid-cols-2">{org.employeeStories.map((s, i) => <li key={i} className="rounded-2xl border p-4 text-sm"><p className="whitespace-pre-line">{s.story}</p><p className="mt-2 text-xs text-muted-foreground"><b className="text-foreground">{s.name}</b>{s.role && `, ${s.role}`}</p></li>)}</ul></section>}
      {org.internshipPrograms.length > 0 && <section><h3 className={heading}>Internship programs</h3><ul className="grid gap-3 md:grid-cols-2">{org.internshipPrograms.map((p, i) => <li key={i} className="rounded-2xl border p-4 text-sm"><p className="font-medium">{p.title}{p.duration && <span className="font-normal text-muted-foreground"> · {p.duration}</span>}</p>{p.description && <p className="mt-1 whitespace-pre-line text-muted-foreground">{p.description}</p>}</li>)}</ul></section>}
    </>
  );
}

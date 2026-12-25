import Link from "next/link";
import { ExternalLink, School, Users } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { COLLEGE_PAGE_SIZE, discoverColleges } from "@/lib/services/campus";
import { EmptyState, FilterBar, FilterInput, FilterSelect, pageParam, Pagination } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** College discovery: verified colleges, their students in numbers, and this company's history with each. */
export async function Colleges({ sp, canRecruit }: { sp: Record<string, string | undefined>; canRecruit: boolean }) {
  const r = await discoverColleges(await getActor(), { q: sp.q, partner: sp.partner, page: pageParam(sp.page) });
  return (
    <>
      <FilterBar action="/company/drives?tab=colleges">
        <input type="hidden" name="tab" value="colleges" />
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="College, city or state" />
        <FilterSelect label="Show" name="partner" defaultValue={sp.partner} allLabel="All colleges" options={[{ value: "1", label: "Partner colleges" }]} />
      </FilterBar>
      {r.total === 0 ? <EmptyState icon={School} title="No colleges found" description={sp.partner && !sp.q ? "Colleges become partners when they mark your partnership active." : "Try another name, city or state."} /> : (
        <>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">{r.colleges.map((c) => (
            <li key={c.id} className="min-w-0">
              <Card className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="truncate font-semibold" title={c.name}>{c.name}</h3><p className="truncate text-xs text-muted-foreground">{[c.place, c.accreditation].filter(Boolean).join(" · ") || "Location not given"}</p></div>
                  {c.partner && <Badge variant="success">Partner</Badge>}
                </div>
                <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                  {([["Students", c.students], ["Open", c.open], ["Applied", c.applicants], ["Hired", c.hired]] as const).map(([label, value]) => (
                    <div key={label} className="flex flex-col-reverse"><dt className="text-[11px] text-muted-foreground">{label}</dt><dd className="font-display text-lg font-semibold tabular-nums">{value.toLocaleString("en-IN")}</dd></div>
                  ))}
                </dl>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  {canRecruit && <Button asChild size="sm"><Link href={`/company/talent?collegeId=${c.id}`} aria-label={`View students of ${c.name}`}><Users /> View students</Link></Button>}
                  {c.website && <Button asChild size="sm" variant="outline"><a href={c.website} target="_blank" rel="noreferrer"><ExternalLink /> Website</a></Button>}
                </div>
              </Card>
            </li>
          ))}</ul>
          <p className="mt-3 text-xs text-muted-foreground">Students: verified on Talentsphere. Open: of those, open to recruiters, so you can find them in Talent Discovery. Applied and hired: at your company.</p>
          {r.total > COLLEGE_PAGE_SIZE && <Card className="mt-4"><Pagination page={r.page} pageSize={COLLEGE_PAGE_SIZE} total={r.total} searchParams={sp} basePath="/company/drives" /></Card>}
        </>
      )}
    </>
  );
}

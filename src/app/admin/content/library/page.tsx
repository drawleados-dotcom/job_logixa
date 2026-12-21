import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { deleteContentAction } from "@/server/actions/admin";
import Link from "next/link";
import { cn, humanize } from "@/lib/utils";
import { ContentDialog } from "../forms";

const KINDS = [
  { kind: "BANNER", id: "banner", title: "Home page banner", hint: "The home page has no place for a banner at the moment, so these aren't shown." },
  { kind: "FAQ", id: "faqs", title: "Questions and answers", hint: "Not shown on the website at the moment." },
  { kind: "TESTIMONIAL", id: "testimonials", title: "Testimonials", hint: "Not shown on the website at the moment." },
] as const;

const AUDIENCES = [{ value: "GENERAL", label: "Everyone" }, { value: "STUDENT", label: "Students" }, { value: "EMPLOYER", label: "Employers" }, { value: "COLLEGE", label: "Colleges" }];

export default async function ContentLibrary({ searchParams }: { searchParams: Promise<{ audience?: string }> }) {
  await requirePortal("SUPER_ADMIN");
  const { audience } = await searchParams; // narrows the FAQs
  const items = await db.contentItem.findMany({ orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageHeader title="Banner & resources" back={{ href: "/admin/content", label: "Content & CMS" }} description="The home page banner, questions and answers, and testimonials." />
      <div className="space-y-6">
        {KINDS.map((k) => {
          const rows = items.filter((i) => i.kind === k.kind && (k.kind !== "FAQ" || !audience || i.audience === audience));
          return (
            <Card key={k.kind} id={k.id} className="scroll-mt-24">
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div><CardTitle>{k.title}</CardTitle><p className="text-xs text-muted-foreground">{k.hint}</p></div>
                <ContentDialog kind={k.kind} audience={k.kind === "FAQ" ? audience : undefined} />
              </CardHeader>
              <CardContent>
                {k.kind === "FAQ" && (
                  <nav aria-label="Audience" className="mb-3 flex flex-wrap gap-1.5">
                    {[{ value: "", label: "All" }, ...AUDIENCES].map((a) => <Link key={a.value} href={`/admin/content/library${a.value ? `?audience=${a.value}` : ""}#faqs`} scroll={false} aria-current={(audience ?? "") === a.value ? "true" : undefined} className={cn("rounded-full px-3 py-1.5 text-xs transition-colors", (audience ?? "") === a.value ? "bg-primary font-medium text-primary-foreground" : "bg-muted hover:bg-secondary")}>{a.label}</Link>)}
                  </nav>
                )}
                {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet.</p> : (
                  <ul className="divide-y">
                    {rows.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{r.title} {!r.published && <StatusBadge status="DRAFT" label="Hidden" />} {r.audience && <span className="text-xs text-muted-foreground">{humanize(r.audience)}</span>}</div>
                          <p className="line-clamp-2 text-sm text-muted-foreground">{r.body}</p>
                          {r.author && <p className="text-xs text-muted-foreground">— {r.author}{r.authorRole && `, ${r.authorRole}`}</p>}
                        </div>
                        <div className="flex gap-1">
                          <ContentDialog kind={r.kind} item={JSON.parse(JSON.stringify(r))} />
                          <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this item?" action={deleteContentAction.bind(null, r.id)}>Delete</ActionButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}

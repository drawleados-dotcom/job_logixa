import { Eye, EyeOff, Trash2 } from "lucide-react";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { templatesForAdmin } from "@/lib/services/resume-templates";
import { DEFAULT_RESUME_TEMPLATE, RESUME_KINDS, layoutInfo } from "@/lib/resume-templates";
import { ResumeSheet } from "@/app/student/resumes/resume-sheet";
import { PageHeader } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { deleteTemplateAction, templateActiveAction } from "@/server/actions/plans";
import { TemplateDialog } from "./editor";

/** The resume and CV templates students can pick, and the plans each comes with. */
export default async function ResumeTemplates() {
  const { templates, plans } = await templatesForAdmin(await requireSuperAdminPage());
  return (
    <>
      <PageHeader title="Resume templates" back={{ href: "/admin/students", label: "Student Management" }} description="The designs students can choose in the resume builder. Add your own from any layout, and choose which student plans each one comes with."
        actions={<TemplateDialog plans={plans} />} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {templates.map(({ preview, ...t }) => {
          const layout = layoutInfo(t.layout);
          const fixed = t.id === DEFAULT_RESUME_TEMPLATE;
          const names = plans.filter((p) => t.planIds.includes(p.id)).map((p) => p.name);
          return (
            <li key={t.id}>
              <Card className="flex h-full flex-col overflow-hidden">
                <div className="flex justify-center border-b bg-muted/60 px-6 py-5"><ResumeSheet layout={preview} label={`${t.name} with sample details`} className={`block w-40 rounded-sm shadow-md ring-1 ring-black/10 ${t.active ? "" : "opacity-50"}`} /></div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2"><h2 className="min-w-0 break-words font-semibold">{t.name}</h2><Badge variant={t.active ? "success" : "warning"}>{t.active ? "Shown" : "Hidden"}</Badge></div>
                  <p className="mt-1 text-sm text-muted-foreground">{t.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{RESUME_KINDS.filter((k) => layout.kinds.includes(k.id)).map((k) => k.name).join(" & ")}</Badge>
                    {layout.photo && <Badge variant="secondary">With photo</Badge>}
                    {(t.everyPlan ? ["Every plan"] : names.length ? names : ["No plan"]).map((n) => <Badge key={n}>{n}</Badge>)}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    <TemplateDialog plans={plans} template={t} />
                    {!fixed && <ActionButton size="sm" variant="outline" action={templateActiveAction.bind(null, t.id, !t.active)}>{t.active ? <><EyeOff /> Hide</> : <><Eye /> Show</>}</ActionButton>}
                    {!fixed && <ActionButton size="sm" variant="ghost" className="text-destructive" action={deleteTemplateAction.bind(null, t.id)} confirm={{ title: `Delete the ${t.name} template?`, description: "Students can't pick it any more. Resumes they already saved with it stay." }}><Trash2 /> Delete</ActionButton>}
                  </div>
                  {fixed && <p className="mt-3 text-xs text-muted-foreground">The builder starts on this one, so it is always there for everyone.</p>}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}

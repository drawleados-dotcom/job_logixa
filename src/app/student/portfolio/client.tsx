"use client";
import * as React from "react";
import { ExternalLink, Code2 as Github, ImagePlus } from "lucide-react";
import { z } from "zod";
import { projectSchema } from "@/lib/validation/student";
import { portfolioSettingsAction, uploadProjectImageAction } from "@/server/actions/student";
import { useActionForm, FInput, FCheckbox } from "@/components/app/form";
import { SectionEditor } from "@/components/forms/section-editor";
import { UploadForm } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withBase } from "@/lib/base-path";

const settingsSchema = z.object({ published: z.boolean(), slug: z.string().trim().min(3).max(60) });

export function PortfolioClient({ published, slug, baseUrl, projects }: { published: boolean; slug: string; baseUrl: string; projects: any[] }) {
  const { form, onSubmit, pending } = useActionForm(settingsSchema, portfolioSettingsAction, { defaultValues: { published, slug } });
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <CardHeader><CardTitle>Public portfolio</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <FInput form={form} name="slug" label="Portfolio URL" hint={`${baseUrl}${form.watch("slug")}`} />
            <FCheckbox form={form} name="published" label="Published (visible to anyone with the link)" />
            <Button type="submit" loading={pending} className="w-full">Save</Button>
          </form>
          {published && <a href={withBase(`/p/${slug}`)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">Open public page <ExternalLink className="h-3 w-3" /></a>}
        </CardContent>
      </Card>
      <div className="lg:col-span-2">
        <SectionEditor kind="project" label="Project" items={projects} schema={projectSchema}
          fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "description", label: "Description", type: "textarea" }, { name: "githubUrl", label: "GitHub URL", type: "url" }, { name: "liveUrl", label: "Live URL", type: "url" }, { name: "skills", label: "Skills used (comma separated)", full: true }, { name: "published", label: "Show on public portfolio", type: "checkbox" }]}
          render={(pr) => ({
            title: <span className="flex items-center gap-2">{pr.title}{!pr.published && <Badge variant="secondary">Hidden</Badge>}</span>,
            body: pr.description,
            extra: (
              <div className="mt-2 space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pr.imageUrl && <img src={pr.imageUrl} alt={pr.title} className="h-32 rounded-md border object-cover" />}
                <div className="flex flex-wrap gap-1">{pr.skills.map((s: string) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {pr.githubUrl && <a href={pr.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary"><Github className="h-3 w-3" /> Code</a>}
                  {pr.liveUrl && <a href={pr.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary"><ExternalLink className="h-3 w-3" /> Live</a>}
                  <UploadForm action={uploadProjectImageAction.bind(null, pr.id)} success="Image uploaded" className="inline-flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 text-primary"><ImagePlus className="h-3 w-3" /> {pr.imageUrl ? "Replace image" : "Add image"}
                      <input type="file" name="file" accept=".png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
                    </label>
                  </UploadForm>
                </div>
              </div>
            ),
          })} />
      </div>
    </div>
  );
}

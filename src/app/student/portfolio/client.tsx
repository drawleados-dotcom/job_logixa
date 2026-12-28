"use client";
import * as React from "react";
import { ExternalLink } from "lucide-react";
import { z } from "zod";
import { portfolioSettingsAction } from "@/server/actions/student";
import { useActionForm, FInput, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";

const settingsSchema = z.object({ published: z.boolean(), slug: z.string().trim().min(3).max(60) });

export function PortfolioSettings({ published, slug, baseUrl }: { published: boolean; slug: string; baseUrl: string }) {
  const { form, onSubmit, pending } = useActionForm(settingsSchema, portfolioSettingsAction, { defaultValues: { published, slug } });
  return (
    <>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        <FInput form={form} name="slug" label="Portfolio URL" hint={`${baseUrl}${form.watch("slug")}`} />
        <FCheckbox form={form} name="published" label="Published (turns on your public profile as well)" />
        <Button type="submit" loading={pending} className="w-full">Save</Button>
      </form>
      {published && <a href={`/portfolio/${slug}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">Open my portfolio <ExternalLink className="h-3 w-3" /></a>}
    </>
  );
}

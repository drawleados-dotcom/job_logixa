"use client";
import * as React from "react";
import Link from "next/link";
import { Copy, ExternalLink, Link2 } from "lucide-react";
import { toast } from "sonner";
import { setProfilePublicAction } from "@/server/actions/student";
import { Button } from "@/components/ui/button";

/** The link to the student's public page (/p/…): turn it on or off, copy it and open it. */
export function ShareCard({ published, slug, baseUrl }: { published: boolean; slug: string | null; baseUrl: string }) {
  const [state, setState] = React.useState({ published, slug });
  const [pending, start] = React.useTransition();
  const url = state.slug ? baseUrl + state.slug : null;
  const change = (next: boolean) => start(async () => {
    const r = await setProfilePublicAction(next);
    if (!r.ok) { toast.error(r.error); return; }
    setState({ published: next, slug: r.data });
    toast.success(r.message);
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(url!); toast.success("Link copied"); }
    catch { toast.error("Couldn't copy the link. Select it and copy it yourself."); }
  };
  return (
    <section aria-labelledby="share" className="panel p-5 sm:p-6 xl:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><Link2 aria-hidden="true" className="h-5 w-5" /></span>
          <h2 id="share" className="font-display text-lg font-semibold tracking-tight">Public profile and URL</h2>
        </div>
        <Button asChild size="sm"><Link href="/student/resumes">Generate resume</Link></Button>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className={`min-w-0 flex-1 break-all rounded-2xl bg-muted px-4 py-2.5 font-mono text-sm ${state.published ? "select-all" : "text-muted-foreground"}`}>{url ?? "Turn it on to get your link"}</div>
        <div className="flex shrink-0 gap-2">
          {state.published && url ? <>
            <Button variant="outline" onClick={copy}><Copy /> Copy</Button>
            <Button asChild variant="outline"><a href={url} target="_blank" rel="noreferrer"><ExternalLink /> Open</a></Button>
          </> : <Button variant="accent" loading={pending} onClick={() => change(true)}>Turn on public profile</Button>}
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {state.published ? "Anyone with the link can see" : "Your profile is private. If you turn this on, anyone with the link can see"} your name, photo, headline, about, college, city, skills, links, projects, experience, certifications and achievements. Your phone, email, date of birth, gender and address stay off that page.
      </p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
        <Link href="/student/portfolio" className="text-brand-teal hover:underline">Change the link or hide projects</Link>
        {state.published && <button type="button" disabled={pending} onClick={() => change(false)} className="text-destructive hover:underline disabled:opacity-50">Turn off</button>}
      </div>
    </section>
  );
}

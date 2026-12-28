"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Sparkles, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { Suggestion } from "@/lib/ats/improve";
import { improveResumeWordingAction, saveImprovedResumeAction } from "@/server/actions/student";
import { askConfirm } from "@/components/app/confirm";
import { useOpenInPage } from "@/components/app/in-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { plural } from "@/lib/utils";
import { Box, tealLink } from "../parts";

const MISSING_LABEL: Record<string, string> = { fullName: "full name", email: "email", phone: "phone", location: "location", links: "links (LinkedIn or GitHub)", skills: "skills" };

export function ImproveResume({ resume, others, role, missing, suggestions: first, texts, score, breakdown, fixes, problem, ai }: {
  resume: { id: string; name: string; file: string; uploaded: boolean }; others: { id: string; name: string }[]; role: string | null; missing: string[];
  suggestions: Suggestion[]; texts: { id: string; title: string; text: string }[];
  score: number | null; breakdown: { label: string; score: number }[]; fixes: { id: string; title: string; detail: string }[]; problem: string; ai: boolean;
}) {
  const router = useRouter(), openPage = useOpenInPage();
  const [suggestions, setSuggestions] = React.useState(first);
  /** The wording for the new version, by the text's id. The student can go on editing it. */
  const [applied, setApplied] = React.useState<Record<string, string>>({});
  const [name, setName] = React.useState(`${resume.name.replace(/\.(pdf|docx)$/i, "").slice(0, 85)} (improved)`);
  const [makeDefault, setMakeDefault] = React.useState(true);
  const [asking, startAsk] = React.useTransition();
  const [saving, startSave] = React.useTransition();
  const apply = (id: string, text: string) => setApplied((a) => ({ ...a, [id]: text }));
  const undo = (id: string) => setApplied(({ [id]: _gone, ...rest }) => rest);
  // Text opened to add a result counts once it has been changed.
  const changes = Object.entries(applied).filter(([id, t]) => t.trim() && t.trim() !== texts.find((x) => x.id === id)?.text.trim());

  const askAi = async () => {
    if (!(await askConfirm({ title: "Get AI suggestions?", description: "This sends your summary, skills, target role and the descriptions of your projects and experience to Anthropic's Claude. Your name and contact details aren't sent.", confirmLabel: "Continue" }))) return;
    startAsk(async () => {
      const res = await improveResumeWordingAction(resume.id);
      if (!res.ok) { toast.error(res.error); return; }
      const better = res.data, n = Object.keys(better).length;
      if (!n) { toast.success("The AI found nothing to reword"); return; }
      setSuggestions((old) => [
        ...texts.filter((t) => better[t.id]).map((t) => ({ id: t.id, title: t.id === "summary" ? t.title : "Description", about: t.id === "summary" ? undefined : t.title, current: t.text, suggested: better[t.id]!, tip: old.find((o) => o.id === t.id)?.tip, ai: true })),
        ...old.filter((o) => !better[o.id]),
      ]);
      toast.success(`${plural(n, "suggestion")} from the AI`);
    });
  };
  const save = () => startSave(async () => {
    const { summary, ...rest } = Object.fromEntries(changes) as Record<string, string>;
    const res = await saveImprovedResumeAction(resume.id, { name, summary, texts: rest, makeDefault });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.message);
    router.push("/student/resumes");
  });

  return (
    <>
      <section aria-label="Resume" className="panel mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary">{ai ? "AI Resume Review" : "Resume Review"}</h2>
          <p className="mt-1 break-words text-sm text-muted-foreground">{resume.file}{role && ` | Target role: ${role}`}</p>
          {others.length > 1 && (
            <label className="mt-3 flex items-center gap-2 text-sm">Resume
              <NativeSelect aria-label="Resume" value={resume.id} onChange={(e) => openPage(`/student/resumes/improve?resumeId=${e.target.value}`)} className="h-9 w-64 max-w-full">{others.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</NativeSelect>
            </label>
          )}
        </div>
        {score !== null && <div className="shrink-0 rounded-2xl bg-brand-teal/[0.12] px-5 py-3 sm:min-w-56"><p className="text-sm text-brand-teal">Resume Readiness</p><p className="font-display text-2xl font-bold tabular-nums text-primary">{score} / 100</p></div>}
      </section>
      {problem && <p role="alert" className="mb-5 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">{problem}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Box title="Recommended Improvements" actions={ai && <Button size="sm" variant="outline" loading={asking} onClick={() => void askAi()}>{!asking && <Sparkles />} Get AI suggestions</Button>}>
          {suggestions.length === 0 ? <p className="rounded-2xl bg-muted p-5 text-sm text-muted-foreground">Your summary and descriptions read well, and they show results. There is nothing to reword.</p> : (
            <ul className="space-y-4">{suggestions.map((s) => <SuggestionCard key={s.id} s={s} text={applied[s.id]} onApply={(t) => apply(s.id, t)} onUndo={() => undo(s.id)} />)}</ul>
          )}
          {fixes.length > 0 && <>
            <h3 className="mb-2 mt-6 font-semibold text-primary">Other fixes</h3>
            <ul className="space-y-2 text-sm">{fixes.map((f) => <li key={f.id} className="rounded-xl border px-4 py-3"><b className="font-medium">{f.title}</b><p className="text-muted-foreground">{f.detail}</p></li>)}</ul>
          </>}
        </Box>

        <div className="min-w-0 space-y-5 lg:sticky lg:top-24">
          {breakdown.length > 0 && (
            <Box title="Resume Score Breakdown">
              <dl className="space-y-3.5 text-sm">{breakdown.map((b) => <div key={b.label} className="flex items-center justify-between gap-3"><dt>{b.label}</dt><dd className="font-bold tabular-nums text-primary">{b.score}<span className="font-normal text-muted-foreground">/100</span></dd></div>)}</dl>
              <p className="mt-4 text-xs text-muted-foreground">Each area is marked out of 100. They count differently towards your readiness.</p>
              <Link href={`/student/resumes/ats?resumeId=${resume.id}`} className={`mt-3 inline-block text-sm ${tealLink}`}>See every check</Link>
            </Box>
          )}
          <Box title="Review & Save">
            <p className="text-sm text-muted-foreground">Accept only accurate suggestions. Your changes are saved as a new version, and this resume stays as it is.</p>
            {resume.uploaded && <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-sm">You uploaded this file, so its layout can&apos;t be edited. The new version is made from your profile, in the Classic template.</p>}
            {missing.length > 0 ? (
              <p className="mt-3 rounded-xl bg-warning/[0.12] px-4 py-3 text-sm">Your profile still needs your {missing.map((m) => MISSING_LABEL[m] ?? m).join(", ")} before a new version can be made. <Link href="/student/profile" className="font-semibold text-primary hover:underline">Complete your profile</Link></p>
            ) : <>
              <label className="mt-4 block text-sm font-medium">Name<Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className="mt-1.5" /></label>
              <label className="mt-3 flex items-center gap-2 text-sm"><Checkbox checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} />Make this my primary resume</label>
            </>}
            <Button className="mt-4 w-full" loading={saving} disabled={!changes.length || missing.length > 0} onClick={save}>Save New Version</Button>
            <p aria-live="polite" className="mt-2 text-center text-xs text-muted-foreground">{changes.length ? `${plural(changes.length, "change")} to save` : "Apply a suggestion to save a new version"}</p>
          </Box>
        </div>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Suggestions are drafts. Never add experience, skills or achievements you don&apos;t have.</p>
    </>
  );
}

function SuggestionCard({ s, text, onApply, onUndo }: { s: Suggestion; text: string | undefined; onApply: (t: string) => void; onUndo: () => void }) {
  const label = "text-xs font-bold uppercase tracking-wide";
  const own = s.current ? "Add Your Result" : "Write It";
  return (
    <li className="rounded-2xl bg-muted p-5">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold text-primary">{s.title}{s.ai && <Badge variant="success"><Sparkles className="h-3 w-3" /> AI</Badge>}</h3>
      {s.about && <p className="break-words text-sm text-muted-foreground">{s.about}</p>}
      <p className={`mt-3 text-warning ${label}`}>Current:</p>
      <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{s.current || "Nothing written yet."}</p>
      {text === undefined ? <>
        <p className={`mt-3 text-brand-teal ${label}`}>Suggested:</p>
        {s.suggested && <p className="mt-1 whitespace-pre-line break-words text-sm text-primary">{s.suggested}</p>}
        {s.tip && <p className={`mt-1 text-sm ${s.suggested ? "text-muted-foreground" : "text-primary"}`}>{s.tip}</p>}
        <div className="mt-3 flex justify-end"><button type="button" onClick={() => onApply(s.suggested ?? s.current)} className={`inline-flex items-center gap-0.5 text-sm ${tealLink}`}>{s.suggested ? "Apply Suggestion" : own} <ChevronRight className="h-4 w-4" /></button></div>
      </> : <>
        <p className={`mt-3 flex items-center gap-1 text-brand-teal ${label}`}><Check className="h-3.5 w-3.5" /> New version:</p>
        <Textarea aria-label={`New wording for ${s.about ?? s.title}`} autoFocus={!s.suggested} value={text} maxLength={s.id === "summary" ? 2000 : 3000} rows={3} onChange={(e) => onApply(e.target.value)} className="mt-1.5" />
        {s.tip && <p className="mt-1.5 text-xs text-muted-foreground">{s.tip}</p>}
        <div className="mt-2 flex justify-end"><Button type="button" size="sm" variant="ghost" onClick={onUndo}><Undo2 /> Undo</Button></div>
      </>}
    </li>
  );
}

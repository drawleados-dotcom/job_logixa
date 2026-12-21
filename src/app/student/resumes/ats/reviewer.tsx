"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { checkResumeAtsAction, reviewResumeAiAction } from "@/server/actions/student";
import type { AiReview, AtsReport } from "@/lib/ats/types";
import { skillsMatch } from "@/lib/ats/score";
import { SkillsMatchView } from "@/components/app/skills-match";
import { askConfirm } from "@/components/app/confirm";

export function AtsReviewer({ resumeId, initialReport, jobId, jobTitle, jobText, aiEnabled }: { resumeId: string; initialReport: AtsReport | null; jobId?: string; jobTitle?: string; jobText: string; aiEnabled: boolean }) {
  const [report, setReport] = useState(initialReport);
  const [description, setDescription] = useState(jobText);
  const [ai, setAi] = useState<AiReview | null>(null);
  const [pending, start] = useTransition();
  const skills = report ? skillsMatch(report) : null;
  function check() { start(async () => { const result = await checkResumeAtsAction(resumeId, description, jobId); if (result.ok) { setReport(result.data); toast.success(result.message); } else toast.error(result.error); }); }
  async function review() { if (!(await askConfirm({ title: "Get an AI review?", description: "This sends the extracted resume text to Anthropic for an AI review.", confirmLabel: "Continue" }))) return; start(async () => { const result = await reviewResumeAiAction(resumeId, description, jobId); if (result.ok) { setAi(result.data); toast.success(result.message); } else toast.error(result.error); }); }
  return <div className="space-y-5">
    {jobTitle && <p className="text-sm text-muted-foreground">Matching against: <b className="text-foreground">{jobTitle}</b></p>}
    <Card><CardHeader><CardTitle>Match a job (optional)</CardTitle></CardHeader><CardContent className="space-y-3"><label className="block text-sm">Paste a job description<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} maxLength={12000} className="mt-1 w-full rounded-xl border bg-background p-3 text-sm" placeholder="Include responsibilities and required skills for a more useful match score." /></label><div className="flex flex-wrap gap-2"><Button onClick={check} loading={pending}>{report ? "Update ATS check" : "Check ATS score"}</Button>{aiEnabled && report && !report.notResume && <Button variant="outline" onClick={review} loading={pending}>Optional AI review</Button>}</div>{aiEnabled && <p className="text-xs text-muted-foreground">AI review sends resume text to Anthropic only after you confirm.</p>}</CardContent></Card>
    {!report ? <Card><CardContent className="p-5 text-sm text-muted-foreground">Run the check to see your score and detailed findings.</CardContent></Card> : report.notResume ? <Card role="alert"><CardContent className="space-y-2 p-5 text-sm"><p className="font-semibold text-destructive">No ATS score</p><p>{report.notResume}</p></CardContent></Card> : <>
      <div className="grid gap-3 sm:grid-cols-3"><Card className="p-5"><p className="text-sm text-muted-foreground">{report.match ? "Job match score" : "ATS score"}</p><p className="text-4xl font-semibold">{report.score}<span className="text-lg text-muted-foreground">/100</span></p><p className="text-sm">{report.label}</p></Card><Card className="p-5"><p className="text-sm text-muted-foreground">Without job match</p><p className="text-3xl font-semibold">{report.baseScore}/100</p><p className="text-sm">{report.held ?? "Saved as your resume badge"}</p></Card><Card className="p-5"><p className="text-sm text-muted-foreground">Extracted content</p><p className="text-3xl font-semibold">{report.resume.words} words</p><p className="text-sm">{report.resume.fileType} · {report.resume.pages ?? "?"} pages</p></Card></div>
      {skills && <Card><CardHeader><CardTitle>Skills match{report.match ? ` · ${report.match.job.title}` : ""}</CardTitle></CardHeader><CardContent><SkillsMatchView match={skills} /></CardContent></Card>}
      <Tabs defaultValue="checks"><TabsList variant="boxes" className="sm:flex-wrap"><TabsTrigger value="checks">Checks</TabsTrigger><TabsTrigger value="grammar">Grammar ({report.issues.length})</TabsTrigger><TabsTrigger value="match">Job match</TabsTrigger><TabsTrigger value="text">ATS text</TabsTrigger><TabsTrigger value="fixes">Top fixes</TabsTrigger>{ai && <TabsTrigger value="ai">AI review</TabsTrigger>}</TabsList>
        <TabsContent value="checks"><div className="grid gap-3 md:grid-cols-2">{report.categories.map((c) => <Card key={c.key} className="p-4"><b>{c.label}</b><span className="float-right font-semibold">{c.score}/100</span><div className="mt-2 space-y-2">{report.checks.filter((x) => x.category === c.key).map((x) => <p key={x.id} className="text-sm"><b>{x.status === "pass" ? "✓" : "!"} {x.label}:</b> {x.detail}{x.fix && <span className="block text-muted-foreground">{x.fix}</span>}</p>)}</div></Card>)}</div></TabsContent>
        <TabsContent value="grammar"><div className="space-y-2">{report.issues.map((x, i) => <Card key={`${x.type}-${i}`} className="p-4 text-sm"><b>{x.type}: {x.found}</b>{x.suggestion && <p>Suggested: {x.suggestion}</p>}<p className="text-muted-foreground">{x.context}</p></Card>)}{!report.issues.length && <p>No grammar or spelling issues found.</p>}</div></TabsContent>
        <TabsContent value="match"><Card className="p-4"><h3 className="font-semibold">{report.match ? `${report.match.score}% match · ${report.match.job.title}` : "Add a job description above to see the match"}</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{report.match?.keywords.map((k) => <p key={k.name} className="text-sm">{k.found ? "✓" : "○"} {k.name} {k.found && k.count > 1 ? `(${k.count})` : ""} <span className="text-muted-foreground">{k.kind}</span></p>)}</div></Card></TabsContent>
        <TabsContent value="text"><Card><CardContent className="whitespace-pre-wrap break-words p-4 font-mono text-xs">{report.text || "No text could be extracted."}</CardContent></Card></TabsContent>
        <TabsContent value="fixes"><div className="space-y-3">{report.suggestions.map((x) => <Card key={x.id} className="p-4"><b>{x.title}</b><p className="mt-1 text-sm">{x.detail}</p></Card>)}{report.bullets.rewrites.map((x, i) => <Card key={i} className="p-4 text-sm"><p><b>Before:</b> {x.original}</p><p><b>After:</b> {x.suggestion}</p></Card>)}</div></TabsContent>
        {ai && <TabsContent value="ai"><Card><CardContent className="space-y-3 p-5"><p>{ai.overall}</p>{ai.strengths.map((x) => <p key={x}>✓ {x}</p>)}{ai.grammar.map((x, i) => <p key={i}><b>{x.original} → {x.corrected}</b><br />{x.explanation}</p>)}{ai.rewrites.map((x, i) => <p key={i}><b>{x.original} → {x.improved}</b><br />{x.why}</p>)}{ai.summarySuggestion && <p><b>Summary suggestion:</b> {ai.summarySuggestion}</p>}</CardContent></Card></TabsContent>}
      </Tabs>
    </>}
  </div>;
}

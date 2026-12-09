import type { Actor } from "@/lib/auth/actor";
import { db } from "@/lib/db";
import { privateUrl } from "@/lib/storage";
import { listInternships } from "@/lib/services/internships";
import { StatusBadge, EmptyState, DL } from "./page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/misc";
import { ActionButton, UploadForm } from "./action-button";
import { internshipStatusAction, completeInternshipAction, uploadInternshipCertificateAction } from "@/server/actions/company";
import { ProgressUpdate } from "@/components/forms/internship-update";
import { formatDate, timeAgo } from "@/lib/utils";
import { Layers, Download } from "lucide-react";

/** Internship tracking list shared by the company ("Interns") and college pages. */
export async function InternshipList({ actor, side, status }: { actor: Actor; side: "company" | "college"; status?: string }) {
  const items = await listInternships(actor, { status });
  const updates = await db.internshipUpdate.findMany({ where: { internshipId: { in: items.map((i) => i.id) } }, include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } });
  const certs = await Promise.all(items.map((i) => (i.certificateKey ? privateUrl(i.certificateKey, `certificate-${i.id}.pdf`) : null)));
  if (!items.length) return <EmptyState icon={Layers} title="No internships" description={side === "company" ? "Hired interns appear here automatically." : "Student internships appear here once students are hired or you record one."} />;
  return (
    <div className="space-y-4">
      {items.map((i, idx) => (
        <Card key={i.id}>
          <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
            <div className="min-w-0"><CardTitle>{i.student.user.name} · {i.title}</CardTitle><p className="text-sm text-muted-foreground">{side === "company" ? (i.college?.name ?? "No college") : i.companyName} · {i.student.department?.code ?? ""}</p></div>
            <StatusBadge status={i.status} />
          </CardHeader>
          <CardContent className="space-y-3">
            <DL items={[["Start", formatDate(i.startDate)], ["End", formatDate(i.endDate)], ["Mentor", i.mentorName], ["Completed", formatDate(i.completedAt)]]} />
            <div className="flex items-center gap-3"><Progress value={i.progress} className="max-w-xs" /><span className="text-sm">{i.progress}%</span></div>
            <div className="flex flex-wrap gap-2">
              {side === "college" && i.status === "PENDING_APPROVAL" && <><ActionButton size="sm" action={internshipStatusAction.bind(null, i.id, "APPROVED")}>Approve</ActionButton><ActionButton size="sm" variant="outline" confirm="Reject this internship?" action={internshipStatusAction.bind(null, i.id, "REJECTED")}>Reject</ActionButton></>}
              {i.status === "APPROVED" && <ActionButton size="sm" variant="outline" action={internshipStatusAction.bind(null, i.id, "ONGOING")}>Mark started</ActionButton>}
              {["APPROVED", "ONGOING"].includes(i.status) && <ActionButton size="sm" variant="success" confirm="Complete internship and issue a certificate?" action={completeInternshipAction.bind(null, i.id)}>Complete & issue certificate</ActionButton>}
              {["APPROVED", "ONGOING"].includes(i.status) && <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Terminate this internship?" action={internshipStatusAction.bind(null, i.id, "TERMINATED")}>Terminate</ActionButton>}
              {certs[idx] && <Button asChild size="sm" variant="outline"><a href={certs[idx]!}><Download /> Certificate</a></Button>}
              {(["ONGOING", "APPROVED", "COMPLETED"] as string[]).includes(i.status) && (
                <UploadForm action={uploadInternshipCertificateAction.bind(null, i.id)} success="Certificate uploaded" className="flex gap-2"><Input type="file" name="file" accept=".pdf" required className="max-w-[200px]" /><Button size="sm" type="submit" variant="outline">Upload certificate</Button></UploadForm>
              )}
            </div>
            {["APPROVED", "ONGOING"].includes(i.status) && <ProgressUpdate id={i.id} kinds={side === "company" ? ["MENTOR_FEEDBACK", "PROGRESS", "NOTE"] : ["NOTE", "PROGRESS"]} />}
            <ul className="space-y-1 border-t pt-2">{updates.filter((u) => u.internshipId === i.id).slice(0, 6).map((u) => <li key={u.id} className="text-sm"><span className="font-medium">{u.author?.name ?? "System"}</span> <span className="text-xs text-muted-foreground">· {u.kind.replace("_", " ").toLowerCase()} · {timeAgo(u.createdAt)}</span> — {u.body}{u.progress != null && ` (${u.progress}%)`}{u.rating && ` ${"★".repeat(u.rating)}`}</li>)}</ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

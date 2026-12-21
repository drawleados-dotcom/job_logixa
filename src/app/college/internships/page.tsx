import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { listInternshipOpportunities } from "@/lib/services/internships";
import { PageHeader, EmptyState, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { InternshipList } from "@/components/app/internship-list";
import { ShareButton, ManualInternshipDialog } from "./forms";
import { formatDate, formatMoney } from "@/lib/utils";
import { Layers } from "lucide-react";

export default async function CollegeInternships() {
  const actor = await requirePortal("COLLEGE");
  const [opps, students] = await Promise.all([
    listInternshipOpportunities(actor),
    db.studentProfile.findMany({ where: { collegeId: actor!.org!.id, collegeLinkStatus: "VERIFIED" }, select: { id: true, user: { select: { name: true } }, rollNumber: true }, orderBy: { user: { name: "asc" } } }),
  ]);
  return (
    <>
      <PageHeader title="Internships" description="Discover company internships, share them with students, and track progress." actions={<ManualInternshipDialog students={students.map((s) => ({ id: s.id, label: `${s.user.name}${s.rollNumber ? ` (${s.rollNumber})` : ""}` }))} />} />
      <Tabs defaultValue="tracking">
        <TabsList><TabsTrigger value="tracking">Student internships</TabsTrigger><TabsTrigger value="opportunities">Opportunities ({opps.length})</TabsTrigger></TabsList>
        <TabsContent value="tracking"><InternshipList actor={actor!} side="college" /></TabsContent>
        <TabsContent value="opportunities">
          {opps.length === 0 ? <EmptyState icon={Layers} title="No open internships" description="Published company internships open to your students appear here." /> : (
            <div className="grid gap-4 md:grid-cols-2">{opps.map((o) => (
              <Card key={o.id}><CardHeader><CardTitle>{o.title}</CardTitle><p className="text-sm text-muted-foreground">{o.org.name} · {o.location}</p></CardHeader><CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2 text-sm"><Badge variant="secondary">{o.stipend ? `${formatMoney(o.stipend, o.currency)}/mo` : "Stipend n/a"}</Badge>{o.durationMonths && <Badge variant="outline">{o.durationMonths} months</Badge>}{o.deadline && <Badge variant="outline">Apply by {formatDate(o.deadline)}</Badge>}<Badge>{o._count.applications} of your students applied</Badge>{o.shares.length > 0 && <StatusBadge status="SENT" label="Shared" />}</div>
                <p className="line-clamp-3 text-sm text-muted-foreground">{o.description}</p>
                <ShareButton jobId={o.id} shared={o.shares.length > 0} />
              </CardContent></Card>
            ))}</div>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

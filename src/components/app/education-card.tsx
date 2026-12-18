import type { Education } from "@prisma/client";
import { GraduationCap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** A candidate's education, newest first (candidate page and Talent Discovery). */
export function EducationCard({ items }: { items: Education[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Education</CardTitle></CardHeader>
      <CardContent>
        {items.length === 0 ? <p className="text-sm text-muted-foreground">No education details added.</p> : (
          <ul className="space-y-4">{items.map((e) => (
            <li key={e.id} className="flex gap-3 text-sm">
              <GraduationCap aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <div className="font-medium">{[e.degree, e.fieldOfStudy].filter(Boolean).join(" · ")}</div>
                <div className="text-muted-foreground">{e.institution}</div>
                <div className="text-xs text-muted-foreground">{[[e.startYear, e.endYear].filter(Boolean).join(" – "), e.grade].filter(Boolean).join(" · ")}</div>
              </div>
            </li>
          ))}</ul>
        )}
      </CardContent>
    </Card>
  );
}

import { BrainCircuit, TriangleAlert, UserCheck, Zap } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { aiOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";
import { aiFeatures } from "./features/features";

export default async function AiControlCenter() {
  const a = await aiOverview(await requirePortal("SUPER_ADMIN"));
  const features = aiFeatures(a);
  const page = "/admin/ai/features";
  const tools = a.configured && a.toolsOn;
  return (
    <AdminSection
      title="AI Control Center" description="What is automated on the platform, how each part decides, and what is sent to an AI model."
      stats={[
        { label: "AI Features", value: features.filter((f) => f.on).length, icon: BrainCircuit, href: page, hint: `Switched on, of ${features.length}` },
        { label: "Model Alerts", value: a.failures, icon: TriangleAlert, tone: a.failures ? "destructive" : "default", href: "/admin/audit?action=_failed&entity=AI", hint: "Failed AI requests, last 7 days" },
        { label: "Human Reviews", value: a.decisions, icon: UserCheck, tone: "success", hint: "Candidates moved by a person, last 7 days" },
        { label: "AI Usage Today", value: a.today, icon: Zap, href: "/admin/audit?entity=AI", hint: "Requests to the AI model" },
      ]}
      rowsLink={{ href: page, label: "All features" }}
      rows={[
        { title: "Student–Job Matching", note: a.matchingOn ? "Explainable skill and eligibility rules" : "Switched off", href: `${page}/matching`, action: "Configure" },
        { title: "Career Readiness", note: a.readinessOn ? "Profile strength and the resume (ATS) score" : "Switched off", href: `${page}/readiness`, action: "Configure" },
        { title: "Hiring Bottleneck Detection", note: !a.bottlenecksOn ? "Switched off" : a.delayed ? `Time-limit rules · ${plural(a.delayed, "candidate")} waiting too long` : "Time-limit rules per employer", href: `${page}/bottlenecks`, action: "Configure" },
        { title: "AI Resume Assistant", note: tools ? "On: reviews resumes with Claude when a student agrees" : a.configured ? "Switched off" : "Off: no AI key is set on the server", href: `${page}/resume`, action: "Configure" },
      ]}
      insights={[
        { title: "Model Monitoring", note: a.week ? `${a.failures} of ${plural(a.week, "request")} failed in the last 7 days` : "No AI requests in the last 7 days", href: "/admin/audit?entity=AI" },
        { title: "Fairness Review", note: "Matching reads skills, eligibility and preferences only, never gender, age or address", href: `${page}#matching` },
        { title: "Human Oversight", note: "Nothing is rejected automatically: people move every candidate", href: `${page}#bottlenecks` },
      ]}
    />
  );
}

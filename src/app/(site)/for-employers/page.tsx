import type { Metadata } from "next";
import { BarChart3, CalendarClock, FileSignature, KanbanSquare, School, Users } from "lucide-react";
import { AudiencePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "For corporates", description: "Hire students and graduates on Grad2Prof: job posting, ATS, interviews, offers and campus drives." };

export default function ForEmployers() {
  return (
    <AudiencePage
      audience="EMPLOYER"
      eyebrow="For corporates & recruiters"
      title="Hire early talent faster, from verified campuses."
      intro="Post jobs and internships, screen eligible applicants on a visual pipeline, run interviews without clashes and issue offers from approved templates."
      cta={{ href: "/register?type=COMPANY", label: "Start hiring" }}
      features={[
        { icon: School, title: "Reach verified students", body: "Open roles to all candidates or only to selected colleges, or recruit through campus placement drives." },
        { icon: KanbanSquare, title: "Applicant tracking", body: "Filter and sort applicants, check eligibility and screening answers, add private notes and move candidates between stages." },
        { icon: CalendarClock, title: "Interview scheduling", body: "One-to-one, panel, online, in-person and campus interviews with conflict checks, reminders and a full history." },
        { icon: FileSignature, title: "Offers from templates", body: "Generate offer letters from approved templates, track versions, answer candidate questions and confirm joining." },
        { icon: Users, title: "Team roles", body: "Admins, recruiters and interviewers each get the access they need — nothing more." },
        { icon: BarChart3, title: "Recruitment analytics", body: "Funnel conversion, time to hire, offer acceptance and recruiter performance, with CSV and Excel export." },
      ]}
      checklist={[
        "Company verification keeps the marketplace trustworthy",
        "Requisition IDs, mandatory vs preferred skills, hiring stages",
        "Required documents and custom screening questions",
        "Drafts, preview, approval, publish, close and archive",
        "Optional participation in live projects and training — never required",
        "Export authorized applicant data any time",
      ]}
    />
  );
}

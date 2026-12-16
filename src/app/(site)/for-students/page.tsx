import type { Metadata } from "next";
import { BadgeCheck, Bell, FileText, KanbanSquare, Search, ShieldCheck } from "lucide-react";
import { AudiencePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "For students", description: "Find jobs and internships, apply in one click and track every application on Grad2Prof." };

export default function ForStudents() {
  return (
    <AudiencePage
      audience="STUDENT"
      eyebrow="For students"
      title="Your campus-to-career journey, in one place."
      intro="Build one verified profile, discover jobs and internships you're eligible for, and follow every application from Applied to Joined."
      cta={{ href: "/register?type=STUDENT", label: "Create your free profile" }}
      features={[
        { icon: Search, title: "Jobs & internships that fit", body: "Filter by skills, location, stipend, salary and deadline. Recommendations match your skills and preferred roles." },
        { icon: BadgeCheck, title: "Know your eligibility up front", body: "Every job shows whether you meet its degree, branch, batch, CGPA and backlog rules — and why not if you don't." },
        { icon: KanbanSquare, title: "Track every application", body: "See each stage — under review, shortlisted, interview, offer, joined — without exposing recruiters' private notes." },
        { icon: FileText, title: "Resumes & documents", body: "Upload resumes or build one, keep versions, and store transcripts and certificates to attach when employers ask." },
        { icon: Bell, title: "Never miss an update", body: "Interview invitations, reminders, offers and campus-drive announcements arrive in-app and by email." },
        { icon: ShieldCheck, title: "You control your data", body: "Choose whether your college sees your applications and whether recruiters can find your profile." },
      ]}
      checklist={[
        "Free for students — no payment needed to apply for jobs",
        "Mobile-verified account and college-verified academic record",
        "Skill proficiency, LeetCode / Codeforces profiles and portfolio",
        "Campus placement drives from your college",
        "Accept or decline offers, or ask the employer a question first",
        "Public portfolio page you can share with anyone",
      ]}
    />
  );
}

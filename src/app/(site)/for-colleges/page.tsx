import type { Metadata } from "next";
import { BarChart3, BadgeCheck, FileSpreadsheet, Megaphone, Scale, Users } from "lucide-react";
import { AudiencePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "For colleges", description: "Run campus placements on Grad2Prof: student records, drives, policies, offers and analytics." };

export default function ForColleges() {
  return (
    <AudiencePage
      audience="COLLEGE"
      eyebrow="For colleges & placement officers"
      title="Run campus placements with less paperwork."
      intro="Manage student records, invite employers to placement drives, enforce your placement policy and verify every outcome — with live reports by department and batch."
      cta={{ href: "/register?type=COLLEGE", label: "Set up your campus" }}
      features={[
        { icon: FileSpreadsheet, title: "Bulk student import", body: "Import students from CSV or Excel with per-row error reports, then invite them to activate their accounts." },
        { icon: BadgeCheck, title: "Academic verification", body: "Confirm each student's CGPA, backlogs, branch and batch so employers can trust the record." },
        { icon: Megaphone, title: "Placement drives", body: "Create drives, invite verified employers, publish schedules and notify exactly the eligible students." },
        { icon: Scale, title: "Your placement policy", body: "Set multiple-offer limits, dream-offer thresholds and drive eligibility rules — enforced automatically." },
        { icon: Users, title: "Offer & joining tracking", body: "See offers, acceptances and joining dates, and verify placement outcomes in one list." },
        { icon: BarChart3, title: "Placement analytics", body: "Placement % by department, batch and employer, package statistics, and CSV / Excel exports." },
      ]}
      checklist={[
        "Department, course and graduation-batch management",
        "Eligibility-based student lists for every drive",
        "Announcements to all students, a department or a batch",
        "Internship sharing, approval and completion certificates",
        "Industry partnership pipeline with MoU uploads",
        "Role-based access for placement officers and faculty",
      ]}
    />
  );
}

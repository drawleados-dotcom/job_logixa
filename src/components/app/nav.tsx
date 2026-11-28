"use client";
import {
  LayoutDashboard, User, FileText, FolderKanban, Search, KanbanSquare, CalendarClock, BadgeCheck, GraduationCap, Briefcase,
  Users, BarChart3, Building2, Settings, Handshake, CalendarDays, Layers, ShieldCheck, ScrollText, LifeBuoy, CreditCard,
  ClipboardList, Mail, School, UserCog, Megaphone,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
export type Portal = "student" | "company" | "college" | "admin";

export const NAV: Record<Portal, { section?: string; items: NavItem[] }[]> = {
  student: [
    { items: [{ href: "/student", label: "Dashboard", icon: LayoutDashboard }] },
    { section: "Career", items: [
      { href: "/student/jobs", label: "Find Jobs", icon: Search },
      { href: "/student/applications", label: "My Applications", icon: KanbanSquare },
      { href: "/student/interviews", label: "Interviews", icon: CalendarClock },
      { href: "/student/offers", label: "Offers", icon: BadgeCheck },
    ] },
    { section: "Campus", items: [
      { href: "/student/drives", label: "Placement Drives", icon: Megaphone },
      { href: "/student/internships", label: "Internships", icon: Layers },
      { href: "/student/events", label: "Events", icon: CalendarDays },
    ] },
    { section: "Profile", items: [
      { href: "/student/profile", label: "My Profile", icon: User },
      { href: "/student/resumes", label: "Resumes", icon: FileText },
      { href: "/student/portfolio", label: "Portfolio", icon: FolderKanban },
    ] },
    { items: [{ href: "/student/support", label: "Help & Support", icon: LifeBuoy }, { href: "/student/settings", label: "Settings", icon: Settings }] },
  ],
  company: [
    { items: [{ href: "/company", label: "Dashboard", icon: LayoutDashboard }] },
    { section: "Recruitment", items: [
      { href: "/company/jobs", label: "Jobs", icon: Briefcase },
      { href: "/company/candidates", label: "Candidates (ATS)", icon: KanbanSquare },
      { href: "/company/interviews", label: "Interviews", icon: CalendarClock },
      { href: "/company/offers", label: "Offers", icon: BadgeCheck },
      { href: "/company/analytics", label: "Analytics", icon: BarChart3 },
    ] },
    { section: "Campus", items: [
      { href: "/company/drives", label: "Campus Drives", icon: Megaphone },
      { href: "/company/internships", label: "Interns", icon: Layers },
      { href: "/company/events", label: "Event Invites", icon: CalendarDays },
    ] },
    { section: "Organization", items: [
      { href: "/company/team", label: "Team", icon: Users },
      { href: "/company/profile", label: "Company Profile", icon: Building2 },
    ] },
    { items: [{ href: "/company/support", label: "Help & Support", icon: LifeBuoy }, { href: "/company/settings", label: "Settings", icon: Settings }] },
  ],
  college: [
    { items: [{ href: "/college", label: "Dashboard", icon: LayoutDashboard }] },
    { section: "Academics", items: [
      { href: "/college/departments", label: "Departments", icon: School },
      { href: "/college/students", label: "Students", icon: GraduationCap },
    ] },
    { section: "Placements", items: [
      { href: "/college/drives", label: "Placement Drives", icon: Megaphone },
      { href: "/college/internships", label: "Internships", icon: Layers },
      { href: "/college/partnerships", label: "Partnerships", icon: Handshake },
      { href: "/college/events", label: "Seminars & Events", icon: CalendarDays },
      { href: "/college/analytics", label: "Analytics", icon: BarChart3 },
    ] },
    { section: "Organization", items: [
      { href: "/college/team", label: "Team", icon: Users },
      { href: "/college/profile", label: "Institution Profile", icon: Building2 },
    ] },
    { items: [{ href: "/college/support", label: "Help & Support", icon: LifeBuoy }, { href: "/college/settings", label: "Settings", icon: Settings }] },
  ],
  admin: [
    { items: [{ href: "/admin", label: "Platform Overview", icon: LayoutDashboard }] },
    { section: "Tenants", items: [
      { href: "/admin/organizations", label: "Organizations", icon: ShieldCheck },
      { href: "/admin/students", label: "Students", icon: GraduationCap },
      { href: "/admin/recruiters", label: "Recruiters & Staff", icon: UserCog },
      { href: "/admin/users", label: "Users & Permissions", icon: Users },
      { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
    ] },
    { section: "Monitoring", items: [
      { href: "/admin/jobs", label: "Job Moderation", icon: Briefcase },
      { href: "/admin/applications", label: "Applications", icon: ClipboardList },
      { href: "/admin/internships", label: "Internships", icon: Layers },
      { href: "/admin/partnerships", label: "Partnerships", icon: Handshake },
      { href: "/admin/analytics", label: "Platform Analytics", icon: BarChart3 },
    ] },
    { section: "System", items: [
      { href: "/admin/tickets", label: "Support Tickets", icon: LifeBuoy },
      { href: "/admin/audit", label: "Audit Logs", icon: ScrollText },
      { href: "/admin/emails", label: "Email Outbox", icon: Mail },
      { href: "/admin/settings", label: "System Settings", icon: Settings },
    ] },
  ],
};

export const SEARCH_TARGET: Record<Portal, { href: string; placeholder: string }> = {
  student: { href: "/student/jobs", placeholder: "Search jobs, companies, skills…" },
  company: { href: "/company/candidates", placeholder: "Search candidates…" },
  college: { href: "/college/students", placeholder: "Search students…" },
  admin: { href: "/admin/users", placeholder: "Search users…" },
};

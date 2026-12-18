"use client";
import {
  LayoutDashboard, User, FileText, FolderKanban, Search, KanbanSquare, CalendarClock, BadgeCheck, GraduationCap, Briefcase,
  Users, BarChart3, Building2, Settings, Handshake, CalendarDays, Layers, ScrollText, LifeBuoy, CreditCard,
  ClipboardList, Mail, School, UserCog, Megaphone, BadgeCheckIcon, Scale, FileText as FileTextIcon, KeyRound, Inbox, Newspaper, FileSpreadsheet,
  Bookmark, Landmark,
} from "lucide-react";

/** `superOnly` items are hidden from Platform Admins (pages and actions are also guarded server-side). */
export type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; superOnly?: boolean };
export type Portal = "student" | "company" | "college" | "admin";

export const NAV: Record<Portal, { section?: string; items: NavItem[] }[]> = {
  student: [
    { items: [{ href: "/student", label: "Career dashboard", icon: LayoutDashboard }] },
    { section: "Jobs", items: [
      { href: "/student/jobs", label: "Explore jobs", icon: Search },
      { href: "/student/internships", label: "Internships", icon: Layers },
      { href: "/student/drives", label: "Placement drives", icon: Megaphone },
      { href: "/student/events", label: "Events", icon: CalendarDays },
    ] },
    { section: "My activity", items: [
      { href: "/student/applications", label: "My applications", icon: KanbanSquare },
      { href: "/student/saved-jobs", label: "Saved jobs", icon: Bookmark },
      { href: "/student/inbox", label: "Inbox", icon: Inbox },
      { href: "/student/interviews", label: "Interviews", icon: CalendarClock },
      { href: "/student/offers", label: "Offers", icon: BadgeCheck },
    ] },
    { section: "My career", items: [
      { href: "/student/profile", label: "My profile", icon: User },
      { href: "/student/resumes", label: "Resume manager", icon: FileText },
      { href: "/student/portfolio", label: "Portfolio", icon: FolderKanban },
    ] },
    { items: [{ href: "/student/support", label: "Help & support", icon: LifeBuoy }, { href: "/student/settings", label: "Settings", icon: Settings }] },
  ],
  company: [
    { items: [{ href: "/company", label: "Dashboard", icon: LayoutDashboard }] },
    { section: "Recruitment", items: [
      { href: "/company/jobs", label: "Jobs", icon: Briefcase },
      { href: "/company/candidates", label: "Candidates", icon: KanbanSquare },
      { href: "/company/talent", label: "Talent Discovery", icon: Search },
      { href: "/company/tasks", label: "Action Center", icon: ClipboardList },
      { href: "/company/inbox", label: "Inbox", icon: Inbox },
      { href: "/company/interviews", label: "Interviews", icon: CalendarClock },
      { href: "/company/offers", label: "Offers", icon: BadgeCheck },
      { href: "/company/templates", label: "Templates", icon: FileTextIcon },
      { href: "/company/analytics", label: "Analytics", icon: BarChart3 },
    ] },
    { section: "Campus", items: [
      { href: "/company/drives", label: "Campus Drives", icon: Megaphone },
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
      { href: "/college/placements", label: "Offers & Joining", icon: BadgeCheckIcon },
      { href: "/college/announcements", label: "Announcements", icon: Newspaper },
      { href: "/college/policy", label: "Placement Policy", icon: Scale },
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
      { href: "/admin/companies", label: "Companies", icon: Building2 },
      { href: "/admin/colleges", label: "Colleges", icon: School },
      { href: "/admin/institutions", label: "Institution Names", icon: Landmark },
      { href: "/admin/students", label: "Students", icon: GraduationCap },
      { href: "/admin/recruiters", label: "Recruiters & Staff", icon: UserCog },
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard, superOnly: true },
    ] },
    { section: "Monitoring", items: [
      { href: "/admin/jobs", label: "Job Approvals", icon: Briefcase },
      { href: "/admin/applications", label: "Applications", icon: ClipboardList },
      { href: "/admin/internships", label: "Internships", icon: Layers },
      { href: "/admin/partnerships", label: "Partnerships", icon: Handshake },
      { href: "/admin/analytics", label: "Platform Analytics", icon: BarChart3 },
      { href: "/admin/reports", label: "Reports & Exports", icon: FileSpreadsheet },
    ] },
    { section: "Website", items: [
      { href: "/admin/content", label: "Content & Announcements", icon: Newspaper },
      { href: "/admin/messages", label: "Contact Messages", icon: Inbox },
    ] },
    { section: "System", items: [
      { href: "/admin/tickets", label: "Support Tickets", icon: LifeBuoy },
      { href: "/admin/audit", label: "Audit Logs", icon: ScrollText },
      { href: "/admin/emails", label: "Email & SMS Outbox", icon: Mail },
      { href: "/admin/permissions", label: "Roles & Permissions", icon: KeyRound },
      { href: "/admin/admins", label: "Platform Admins", icon: UserCog, superOnly: true },
      { href: "/admin/settings", label: "System Settings", icon: Settings },
    ] },
  ],
};

/** Sidebar items repeated in the account menu, picked by link so labels and icons stay identical. */
function pick(portal: Portal, hrefs: string[]): NavItem[] {
  const items = NAV[portal].flatMap((g) => g.items);
  return hrefs.map((href) => {
    const item = items.find((i) => i.href === href);
    if (!item) throw new Error(`ACCOUNT_MENU: ${href} is not in the ${portal} navigation`);
    return item;
  });
}

/** The account menu (avatar, top right), in groups separated by a divider. */
export const ACCOUNT_MENU: Record<Portal, NavItem[][]> = {
  student: [pick("student", ["/student/support", "/student/settings"])], // applications, profile and resumes are in the sidebar
  company: [pick("company", ["/company/profile", "/company/team"]), pick("company", ["/company/support", "/company/settings"])],
  college: [pick("college", ["/college/profile", "/college/team"]), pick("college", ["/college/support", "/college/settings"])],
  admin: [], // keeps the single "Account settings" link
};

/** The top bar search of each portal. Students and employers have none: Find Jobs and Candidates have their own. */
export const SEARCH_TARGET: Partial<Record<Portal, { href: string; placeholder: string }>> = {
  college: { href: "/college/students", placeholder: "Search students…" },
  admin: { href: "/admin/users", placeholder: "Search users…" },
};

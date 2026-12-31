import type { OrgStatus, OrgType } from "@prisma/client";
import type { Row } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";
import { orgHref } from "./org-types";

type Org = { id: string; type: OrgType; name: string; status: OrgStatus; city: string | null; industry: string | null; _count: { students: number; jobs: number } };
const STATUS: Record<OrgStatus, string> = { PENDING: "Verification pending", VERIFIED: "Active", SUSPENDED: "Suspended", REJECTED: "Rejected" };

/** "Verification pending · Hyderabad" or "Active · 1420 students". `onboarding`: still filling in its profile, so nothing to review yet. */
export function orgRow(o: Org, onboarding = false): Row {
  const detail = o.status === "VERIFIED" ? (o.type === "COLLEGE" ? plural(o._count.students, "student") : plural(o._count.jobs, "job")) : o.city ?? o.industry;
  return { title: o.name, note: [onboarding ? "Onboarding" : STATUS[o.status], detail].filter(Boolean).join(" · "), href: orgHref(o), action: o.status === "PENDING" && !onboarding ? "Review" : o.status === "SUSPENDED" ? "Investigate" : "View" };
}

import type { OrgMemberRole, UserRole } from "@prisma/client";

/**
 * Role-based access control — single source of truth.
 *
 * The guards in lib/auth/guards.ts import the role groups below, and the admin
 * "Roles & permissions" page renders MATRIX, so the documented matrix is the enforced one.
 * Every service call additionally scopes data to the actor's own organization / records.
 */

// ── Organization member role groups (used by requireOrg guards) ──
export const ORG_ADMIN_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN"];
/** Employer roles that post jobs, move candidates, schedule interviews and issue offers. */
export const RECRUITER_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "RECRUITER"];
/** Employer roles that may evaluate candidates (rating, notes, interview feedback). */
export const EVALUATOR_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "RECRUITER", "INTERVIEWER"];
/** College roles that coordinate drives, verify students and confirm placements. */
export const PLACEMENT_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "PLACEMENT_OFFICER"];
/** All college staff (faculty may maintain student records). */
export const COLLEGE_STAFF_ROLES: OrgMemberRole[] = ["OWNER", "ADMIN", "PLACEMENT_OFFICER", "FACULTY"];

// ── Platform roles ──
export const ADMIN_ROLES: UserRole[] = ["SUPER_ADMIN", "PLATFORM_ADMIN"];
export const isAdminRole = (role: UserRole | undefined | null) => !!role && ADMIN_ROLES.includes(role);

export type Principal =
  | "STUDENT"
  | "EMPLOYER_ADMIN" | "RECRUITER" | "INTERVIEWER"
  | "COLLEGE_ADMIN" | "PLACEMENT_OFFICER" | "FACULTY"
  | "PLATFORM_ADMIN" | "SUPER_ADMIN";

export const PRINCIPAL_LABEL: Record<Principal, string> = {
  STUDENT: "Student",
  EMPLOYER_ADMIN: "Employer Admin",
  RECRUITER: "Recruiter / HR",
  INTERVIEWER: "Interviewer",
  COLLEGE_ADMIN: "College Admin",
  PLACEMENT_OFFICER: "Placement Officer",
  FACULTY: "Faculty",
  PLATFORM_ADMIN: "Platform Admin",
  SUPER_ADMIN: "Super Admin",
};

export function principalOf(role: UserRole, memberRole?: OrgMemberRole | null): Principal {
  if (role === "STUDENT" || role === "SUPER_ADMIN" || role === "PLATFORM_ADMIN") return role;
  if (role === "COMPANY") return memberRole === "INTERVIEWER" ? "INTERVIEWER" : memberRole === "RECRUITER" ? "RECRUITER" : "EMPLOYER_ADMIN";
  return memberRole === "PLACEMENT_OFFICER" ? "PLACEMENT_OFFICER" : memberRole === "FACULTY" ? "FACULTY" : "COLLEGE_ADMIN";
}

export type Action = "view" | "create" | "edit" | "approve" | "export" | "delete";
export const ACTIONS: Action[] = ["view", "create", "edit", "approve", "export", "delete"];

/** Scope qualifiers shown in the matrix. */
export type Scope = "own" | "org" | "oversight" | "override";
export const SCOPE_NOTE: Record<Scope, string> = {
  own: "Own records only",
  org: "Limited to the user's own organization / assigned resources",
  oversight: "Read-only oversight across organizations",
  override: "Override by an authorized admin; always written to the audit log",
};

type Grant = Partial<Record<Action, Scope | true>>;
export type Capability = { key: string; label: string; grants: Partial<Record<Principal, Grant>> };

const EMPLOYER_RECRUITING: Principal[] = ["EMPLOYER_ADMIN", "RECRUITER"];
const COLLEGE_PLACEMENT: Principal[] = ["COLLEGE_ADMIN", "PLACEMENT_OFFICER"];
const each = (ps: Principal[], g: Grant) => Object.fromEntries(ps.map((p) => [p, g])) as Partial<Record<Principal, Grant>>;

export const MATRIX: Capability[] = [
  { key: "profile", label: "Own profile & account", grants: each(["STUDENT", "EMPLOYER_ADMIN", "RECRUITER", "INTERVIEWER", "COLLEGE_ADMIN", "PLACEMENT_OFFICER", "FACULTY", "PLATFORM_ADMIN", "SUPER_ADMIN"], { view: "own", edit: "own" }) },
  {
    key: "application", label: "Job applications",
    grants: {
      STUDENT: { view: "own", create: "own", edit: "own" }, // apply, withdraw
      ...each(EMPLOYER_RECRUITING, { view: "org", edit: "org", export: "org" }), // shortlist / move stages
      INTERVIEWER: { view: "org" },
      ...each(COLLEGE_PLACEMENT, { view: "org" }), // students who consented to share
      PLATFORM_ADMIN: { view: "oversight", export: "oversight" },
      SUPER_ADMIN: { view: "oversight", export: "oversight" },
    },
  },
  {
    key: "job", label: "Job postings",
    grants: {
      STUDENT: { view: true },
      ...each(EMPLOYER_RECRUITING, { view: "org", create: "org", edit: "org", delete: "org" }),
      INTERVIEWER: { view: "org" },
      ...each(COLLEGE_PLACEMENT, { view: true }),
      PLATFORM_ADMIN: { view: true, approve: true, edit: "override" }, // approve submissions, moderate
      SUPER_ADMIN: { view: true, approve: true, edit: "override" },
    },
  },
  {
    key: "screening", label: "Shortlisting & candidate evaluation",
    grants: {
      ...each(EMPLOYER_RECRUITING, { view: "org", edit: "org" }),
      INTERVIEWER: { view: "org", edit: "org" }, // ratings, notes, feedback
      PLATFORM_ADMIN: { view: "oversight" },
      SUPER_ADMIN: { view: "oversight" },
    },
  },
  {
    key: "interview", label: "Interviews",
    grants: {
      STUDENT: { view: "own", edit: "own" }, // confirm attendance
      ...each(EMPLOYER_RECRUITING, { view: "org", create: "org", edit: "org", delete: "org" }),
      INTERVIEWER: { view: "org", edit: "org" },
      ...each(COLLEGE_PLACEMENT, { view: "org" }),
    },
  },
  {
    key: "offer", label: "Offers & joining",
    grants: {
      STUDENT: { view: "own", approve: "own" }, // accept / decline / request clarification
      ...each(EMPLOYER_RECRUITING, { view: "org", create: "org", edit: "org", delete: "org" }),
      ...each(COLLEGE_PLACEMENT, { view: "org", approve: "org" }), // verify placement outcome
      PLATFORM_ADMIN: { view: "oversight", export: "oversight" },
      SUPER_ADMIN: { view: "oversight", export: "oversight" },
    },
  },
  {
    key: "offerTemplate", label: "Offer letter templates",
    grants: {
      EMPLOYER_ADMIN: { view: "org", create: "org", edit: "org", approve: "org", delete: "org" },
      RECRUITER: { view: "org", create: "org", edit: "org" },
    },
  },
  {
    key: "studentRecords", label: "Student records & academic verification",
    grants: {
      STUDENT: { view: "own", edit: "own" },
      ...each(COLLEGE_PLACEMENT, { view: "org", create: "org", edit: "org", approve: "org", export: "org", delete: "org" }),
      FACULTY: { view: "org", create: "org", edit: "org", export: "org" },
      PLATFORM_ADMIN: { view: "oversight" },
      SUPER_ADMIN: { view: "oversight", approve: "override" },
    },
  },
  {
    key: "drive", label: "Placement drives & announcements",
    grants: {
      STUDENT: { view: "own" },
      ...each(EMPLOYER_RECRUITING, { view: "org", approve: "org" }), // accept / decline invitations
      ...each(COLLEGE_PLACEMENT, { view: "org", create: "org", edit: "org", delete: "org" }),
      FACULTY: { view: "org" },
    },
  },
  {
    key: "placementPolicy", label: "College placement policies",
    grants: { COLLEGE_ADMIN: { view: "org", edit: "org" }, PLACEMENT_OFFICER: { view: "org", edit: "org" }, FACULTY: { view: "org" } },
  },
  {
    key: "orgVerification", label: "Employer & college verification",
    grants: { PLATFORM_ADMIN: { view: true, approve: true }, SUPER_ADMIN: { view: true, approve: true } },
  },
  {
    key: "institutionNames", label: "College & university names students type (approve, fix, reject)",
    grants: { PLATFORM_ADMIN: { view: true, approve: true }, SUPER_ADMIN: { view: true, approve: true } },
  },
  {
    key: "team", label: "Team members & org roles",
    grants: {
      EMPLOYER_ADMIN: { view: "org", create: "org", edit: "org", delete: "org" },
      RECRUITER: { view: "org" }, INTERVIEWER: { view: "org" },
      COLLEGE_ADMIN: { view: "org", create: "org", edit: "org", delete: "org" },
      PLACEMENT_OFFICER: { view: "org" }, FACULTY: { view: "org" },
      PLATFORM_ADMIN: { view: "oversight" },
      SUPER_ADMIN: { view: true, edit: true },
    },
  },
  {
    key: "users", label: "User accounts (suspend / reactivate; delete student accounts)",
    grants: { PLATFORM_ADMIN: { view: true, edit: true, export: true, delete: true }, SUPER_ADMIN: { view: true, create: true, edit: true, export: true, delete: true } },
  },
  {
    key: "analytics", label: "Reports & analytics",
    grants: {
      STUDENT: { view: "own" },
      ...each(EMPLOYER_RECRUITING, { view: "org", export: "org" }),
      ...each(COLLEGE_PLACEMENT, { view: "org", export: "org" }),
      FACULTY: { view: "org" },
      PLATFORM_ADMIN: { view: true, export: true },
      SUPER_ADMIN: { view: true, export: true },
    },
  },
  {
    key: "content", label: "Website content (FAQs, testimonials, banner)",
    grants: { PLATFORM_ADMIN: { view: true, create: true, edit: true, delete: true }, SUPER_ADMIN: { view: true, create: true, edit: true, delete: true } },
  },
  {
    key: "support", label: "Support tickets & contact messages",
    grants: {
      ...each(["STUDENT", "EMPLOYER_ADMIN", "RECRUITER", "INTERVIEWER", "COLLEGE_ADMIN", "PLACEMENT_OFFICER", "FACULTY"], { view: "own", create: "own" }),
      PLATFORM_ADMIN: { view: true, edit: true },
      SUPER_ADMIN: { view: true, edit: true },
    },
  },
  { key: "audit", label: "Audit logs", grants: { PLATFORM_ADMIN: { view: true }, SUPER_ADMIN: { view: true } } },
  { key: "subscriptions", label: "Subscriptions & billing", grants: { SUPER_ADMIN: { view: true, edit: true } } },
  { key: "settings", label: "Platform settings, master data & admin roles", grants: { PLATFORM_ADMIN: { view: true }, SUPER_ADMIN: { view: true, edit: true, create: true, delete: true } } },
];

export function can(principal: Principal, capability: string, action: Action): Scope | true | undefined {
  return MATRIX.find((c) => c.key === capability)?.grants[principal]?.[action];
}

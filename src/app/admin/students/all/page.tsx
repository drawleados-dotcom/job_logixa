import { PlacementStatus, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { userStatusAction } from "@/server/actions/admin";
import { AcademicOverride } from "../override";
import { DeleteStudentButton } from "@/components/app/delete-student";
import { requirePortal } from "@/lib/auth/current";
import { duplicateStudentsWhere, flaggedStudentsWhere } from "@/lib/services/admin-overview";
import { graduationYearOptions } from "@/lib/services/settings";
import { ResetAccessButton } from "@/components/app/reset-access";
import { plural } from "@/lib/utils";
import { BulkSelect, BulkDeleteBar, SelectAll, RowSelect } from "@/components/app/bulk-delete";
import { listParams, wholeNumber } from "@/lib/list-params";

const PAGE = 30;
/** The lists behind the figures of Student Management. */
const VIEWS = {
  verified: { title: "Verified students", hint: "Their college confirmed their academics", where: async () => ({ academicVerifiedAt: { not: null } }) },
  awaiting: { title: "Waiting for their college", hint: "The college confirms its own students under Students in its portal", where: async () => ({ collegeLinkStatus: "PENDING" as const }) },
  flagged: { title: "Flagged students", hint: "Suspended, or sharing a mobile number with another account", where: flaggedStudentsWhere },
  duplicates: { title: "Possible duplicates", hint: "Accounts that share a mobile number", where: duplicateStudentsWhere },
  open: { title: "Open to recruiters", hint: "They let recruiters find their profile. Students change this in their own settings", where: async () => ({ openToRecruiters: true }) },
};
/** Skills are stored as students typed them, so the usual capitalisations are tried. */
const skillSpellings = (s: string) => { const t = s.trim(); return [...new Set([t, t.toLowerCase(), t.toUpperCase(), t[0]!.toUpperCase() + t.slice(1).toLowerCase(), t.replace(/\b\w/g, (c) => c.toUpperCase())])]; };

export default async function AdminStudents({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { placement: PlacementStatus, batch: wholeNumber, view: VIEWS });
  const page = pageParam(sp.page);
  const has = { contains: sp.q, mode: "insensitive" as const };
  const batch = Number(sp.batch);
  const view = VIEWS[sp.view as keyof typeof VIEWS];
  const where: Prisma.StudentProfileWhereInput = {
    AND: [
      sp.q ? { OR: [{ user: { name: has } }, { user: { email: has } }, { rollNumber: has }, { phone: has }, { college: { name: has } }, { collegeName: has }] } : {},
      view ? await view.where() : {},
    ],
    ...(sp.placement ? { placementStatus: sp.placement as never } : {}),
    ...(batch ? { graduationYear: batch } : {}),
    ...(sp.skill?.trim() ? { skills: { hasSome: skillSpellings(sp.skill) } } : {}),
  };
  const [rows, total] = await Promise.all([db.studentProfile.findMany({ where, skip: (page - 1) * PAGE, take: PAGE, orderBy: sp.view === "duplicates" ? { phone: "asc" } : { createdAt: "desc" }, include: { user: true, college: { select: { name: true } }, _count: { select: { applications: true } } } }), db.studentProfile.count({ where })]);
  const isSuper = (await requirePortal("SUPER_ADMIN")).role === "SUPER_ADMIN";
  return (
    <>
      <PageHeader title={view?.title ?? "All students"} back={{ href: "/admin/students", label: "Student Management" }} description={`${plural(total, "student account")}${view ? `. ${view.hint}` : ""}`} />
      <FilterBar action="/admin/students/all">
        {view && <input type="hidden" name="view" value={sp.view} />}
        <FilterInput label="Name, email, roll number or college" name="q" defaultValue={sp.q} />
        <FilterInput label="Skill" name="skill" defaultValue={sp.skill} className="col-span-1 sm:max-w-[180px]" />
        <FilterSelect label="Batch" name="batch" defaultValue={sp.batch} options={graduationYearOptions().map((y) => ({ value: String(y), label: String(y) }))} />
        <FilterSelect label="Placement" name="placement" defaultValue={sp.placement} options={[{ value: "PLACED", label: "Placed" }, { value: "UNPLACED", label: "Unplaced" }]} />
      </FilterBar>
      <Card><BulkSelect>{isSuper && <BulkDeleteBar kind="user" noun="student" />}<Table><THead><TR>{isSuper && <TH className="w-10"><SelectAll ids={rows.map((s) => s.userId)} /></TH>}<TH>Student</TH><TH>College</TH><TH>Link</TH><TH>Applications</TH><TH>Placement</TH><TH>Academics</TH><TH>Account</TH><TH></TH></TR></THead>
        <TBody>{rows.map((s) => <TR key={s.id}>{isSuper && <TD><RowSelect id={s.userId} label={s.user.name} /></TD>}<TD><div className="font-medium">{s.user.name}</div><div className="text-xs text-muted-foreground">{s.user.email}</div>{sp.view === "duplicates" && <div className="text-xs text-warning">{s.phone}</div>}</TD><TD>{s.college?.name ?? s.collegeName ?? "—"}{s.graduationYear && <div className="text-xs text-muted-foreground">Batch {s.graduationYear}</div>}</TD><TD><StatusBadge status={s.collegeLinkStatus} /></TD><TD>{s._count.applications}</TD><TD><StatusBadge status={s.placementStatus} /></TD><TD><span className="text-xs">{s.academicVerifiedAt ? "Verified" : "Not verified"}</span>{isSuper && <AcademicOverride studentId={s.id} verified={!!s.academicVerifiedAt} />}</TD><TD><StatusBadge status={s.user.status} /></TD>
          <TD><div className="flex items-center justify-end gap-1">
            {s.user.status === "SUSPENDED" ? <ActionButton size="sm" variant="outline" action={userStatusAction.bind(null, s.userId, "ACTIVE")}>Reactivate</ActionButton> : <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Suspend student?" action={userStatusAction.bind(null, s.userId, "SUSPENDED")}>Suspend</ActionButton>}
            {s.user.status === "ACTIVE" && <ResetAccessButton userId={s.userId} email={s.user.email} />}
            <DeleteStudentButton userId={s.userId} name={s.user.name} email={s.user.email} applications={s._count.applications} placed={s.placementStatus === "PLACED"} />
          </div></TD></TR>)}</TBody>
      </Table></BulkSelect><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/students/all" /></Card>
    </>
  );
}

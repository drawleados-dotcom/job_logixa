import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BadgeCheck, Briefcase, CalendarClock, CheckCircle2, Code2, Download, ExternalLink, Eye, FileText, Globe, Link2, Mail, MapPin, Phone, Star, Trash2, Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getActor } from "@/lib/auth/current";
import { profileCompletion } from "@/lib/services/student";
import { getAllSettings } from "@/lib/services/settings";
import { assetUrl, privateUrl } from "@/lib/storage";
import { achievementSchema, certificationSchema, educationSchema, experienceSchema, projectSchema } from "@/lib/validation/student";
import { deleteResumeAction, setDefaultResumeAction } from "@/server/actions/student";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { CompletionRing } from "@/components/app/completion-ring";
import { SectionEditor } from "@/components/forms/section-editor";
import { formatDate, humanize } from "@/lib/utils";
import { EditDialog } from "./edit-dialog";
import { AcademicForm, LinksForm, PersonalForm } from "./forms";
import { CodingProfilesEditor, SkillsEditor } from "./skills";
import { DocumentsPanel } from "./documents";
import { PhotoButton, ResumeUpload } from "./uploads";

/** Old ?tab= links (notifications, emails) land on the matching section. */
const TAB_SECTION: Record<string, string> = { personal: "personal", academic: "academic", education: "academic", skills: "skills", experience: "experience", certifications: "documents", achievements: "experience", documents: "documents" };

/** Where each "still missing" item of the completion score is fixed. */
const FIX: Record<string, string> = {
  "Profile photo": "#top", Headline: "#personal", "About / bio": "#personal", Phone: "/student/settings#mobile", Location: "#personal", Address: "#personal",
  College: "#academic", Department: "#academic", "Graduation year": "#academic", CGPA: "#academic", "Degree & branch": "#academic", Education: "#academic",
  "Skills (3+)": "#skills", "Skill proficiency": "#skills", "Mobile verified": "/student/settings#mobile", "Preferred roles": "/student/preferences",
  "Salary expectations": "/student/preferences", Projects: "#projects", "Certifications or experience": "#experience", Resume: "#resume", "Documents (transcript / certificates)": "#documents",
};

const CODING_URL: Record<string, (h: string) => string> = {
  LeetCode: (h) => `https://leetcode.com/u/${h}`, Codeforces: (h) => `https://codeforces.com/profile/${h}`, CodeChef: (h) => `https://www.codechef.com/users/${h}`,
  HackerRank: (h) => `https://www.hackerrank.com/profile/${h}`, HackerEarth: (h) => `https://www.hackerearth.com/@${h}`, GeeksforGeeks: (h) => `https://www.geeksforgeeks.org/user/${h}`,
  AtCoder: (h) => `https://atcoder.jp/users/${h}`, Kaggle: (h) => `https://www.kaggle.com/${h}`,
};

const JOINING: Record<string, string> = { IMMEDIATE: "Can join immediately", AFTER_GRADUATION: "Joins after graduation", NOTICE_PERIOD: "Joins after notice period" };
const lakhs = (rupees: number) => +(rupees / 100_000).toFixed(2);
function duration(start?: Date | null, end?: Date | null) {
  if (!start) return "";
  const months = Math.max(1, ((end ?? new Date()).getFullYear() - start.getFullYear()) * 12 + (end ?? new Date()).getMonth() - start.getMonth() + 1);
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} yr${y > 1 ? "s" : ""}`, m && `${m} mo${m > 1 ? "s" : ""}`].filter(Boolean).join(" ");
}

/** A profile section: title, optional description and action (Edit / Add), then its content. */
function Section({ id, title, description, action, children }: { id: string; title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-24">
      <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-5">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-6 px-6 pb-6">{children}</div>
    </Card>
  );
}

/** A part of a section, with its own heading (and anchor). */
function Part({ id, title, action, children }: { id?: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 border-t pt-5 first:border-t-0 first:pt-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Label / value pairs; empty values show a muted dash. */
function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium">{value === null || value === undefined || value === "" || value === false ? <span className="font-normal text-muted-foreground">—</span> : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function HeaderFact({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return <div className="flex min-w-0 items-center gap-2.5"><Icon className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 truncate">{children}</span></div>;
}
const Verified = ({ ok, fix }: { ok: boolean; fix: string }) =>
  ok ? <CheckCircle2 aria-label="verified" className="ml-1.5 inline h-4 w-4 shrink-0 fill-success text-card" /> : <Link href={fix} className="ml-2 text-xs font-semibold text-primary hover:underline">Verify</Link>;
const AddLink = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="font-medium text-primary hover:underline">{children}</Link>;

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = (await getActor())!;
  const { tab } = await searchParams;
  if (tab === "preferences") redirect("/student/preferences");
  if (tab) redirect(`/student/profile#${TAB_SECTION[tab] ?? "top"}`);
  const studentId = actor.studentId!;

  const [p, colleges, completion, settings, docs, resumes, avatar] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({
      where: { id: studentId },
      include: {
        educations: { orderBy: { endYear: "desc" } }, experiences: { orderBy: [{ current: "desc" }, { startDate: "desc" }] }, certifications: { orderBy: { issuedOn: "desc" } },
        achievements: { orderBy: { date: "desc" } }, projects: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }, college: { select: { name: true } },
        department: { select: { name: true } }, course: { select: { name: true } },
      },
    }),
    db.organization.findMany({
      where: { type: "COLLEGE", status: "VERIFIED" },
      select: { id: true, name: true, departments: { select: { id: true, name: true, code: true, courses: { select: { id: true, name: true } } }, orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
    }),
    profileCompletion(studentId),
    getAllSettings(),
    db.studentDocument.findMany({ where: { studentId }, orderBy: { createdAt: "desc" } }),
    db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    assetUrl(actor.avatarKey),
  ]);
  const [documents, resumeUrls] = await Promise.all([
    Promise.all(docs.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) }))),
    Promise.all(resumes.map(async (r) => ({ view: await privateUrl(r.fileKey), download: await privateUrl(r.fileKey, `${r.name.replace(/[^\w.-]+/g, "_")}${r.mimeType === "application/pdf" ? ".pdf" : ".docx"}`) }))),
  ]);
  // Client forms get plain JSON (dates as strings).
  const plain = JSON.parse(JSON.stringify({ ...p, name: actor.name }));
  const institution = p.college?.name ?? p.collegeName;
  const place = [p.city, p.country].filter(Boolean).join(", ");
  const years = Number(p.totalExperienceYears ?? 0);
  const salary = p.expectedSalaryMin == null ? null
    : p.expectedSalaryMax != null && p.expectedSalaryMax !== p.expectedSalaryMin ? `₹${lakhs(p.expectedSalaryMin)} – ${lakhs(p.expectedSalaryMax)} LPA` : `₹${lakhs(p.expectedSalaryMin)} LPA`;
  const availability = p.availability === "FROM_DATE" ? (p.availableFrom ? `Available from ${formatDate(p.availableFrom)}` : "Available from a set date")
    : p.availability ? JOINING[p.availability] ?? humanize(p.availability) : null;
  const linkCount = [p.linkedinUrl, p.githubUrl, p.websiteUrl].filter(Boolean).length;

  const quickLinks: { id: string; label: string; done: boolean }[] = [
    { id: "personal", label: "Personal details", done: !!(p.bio && p.city && p.dateOfBirth) },
    { id: "academic", label: "Academic details", done: !!(institution && p.degree && p.graduationYear) },
    { id: "skills", label: "Key skills", done: p.skillDetails.length > 0 },
    { id: "experience", label: "Internships & employment", done: p.experiences.length > 0 },
    { id: "projects", label: "Projects", done: p.projects.length > 0 },
    { id: "coding", label: "Coding profiles", done: p.codingProfiles.length > 0 },
    { id: "resume", label: "Resume", done: resumes.length > 0 },
    { id: "documents", label: "Certificates & transcripts", done: docs.length > 0 },
    { id: "links", label: "Links", done: linkCount > 0 },
  ];

  return (
    <div id="top" className="mx-auto max-w-6xl space-y-6">
      <h1 className="sr-only">My Profile</h1>

      {/* ───── Header card ───── */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center lg:flex-1">
            <div className="relative">
              <CompletionRing percent={completion.percent} size={148} stroke={6} labelClassName="bg-card">
                <Avatar name={actor.name} src={avatar} className="h-full w-full text-3xl" />
              </CompletionRing>
              <PhotoButton hasPhoto={!!avatar} />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex items-center justify-center gap-1 sm:justify-start">
                <h2 className="truncate text-2xl font-semibold">{actor.name}</h2>
                <EditDialog title="Personal details" iconOnly wide><PersonalForm p={plain} /></EditDialog>
              </div>
              <p className="font-medium text-primary">{p.headline || <span className="text-muted-foreground">Add a headline so recruiters know what you do</span>}</p>
              {(p.degree || institution) && <p className="text-sm text-muted-foreground">{[p.degree && `${p.degree}${p.branch ? `, ${p.branch}` : ""}`, institution].filter(Boolean).join(" · ")}</p>}
              <p className="mt-1 text-xs text-muted-foreground">Profile last updated · <b className="font-medium text-foreground">{formatDate(p.updatedAt)}</b></p>
              <div className="mt-4 grid gap-x-8 gap-y-2.5 border-t pt-4 text-left text-sm sm:grid-cols-2">
                <div className="space-y-2.5">
                  <HeaderFact icon={MapPin}>{place || <AddLink href="#personal">Add location</AddLink>}</HeaderFact>
                  <HeaderFact icon={Briefcase}>{years > 0 ? `${years} year${years === 1 ? "" : "s"} experience` : "Fresher"}</HeaderFact>
                  <HeaderFact icon={Wallet}>{salary ? `${salary} expected` : <AddLink href="/student/preferences">Add expected salary</AddLink>}</HeaderFact>
                </div>
                <div className="space-y-2.5 sm:border-l sm:pl-8">
                  <HeaderFact icon={Phone}>{actor.phone ? <>{actor.phone}<Verified ok={actor.phoneVerified} fix="/student/settings#mobile" /></> : <AddLink href="/student/settings#mobile">Add mobile number</AddLink>}</HeaderFact>
                  <HeaderFact icon={Mail}>{actor.email}<Verified ok={actor.emailVerified} fix="/student/settings" /></HeaderFact>
                  <HeaderFact icon={CalendarClock}>{availability ?? <AddLink href="/student/preferences">Add when you can join</AddLink>}</HeaderFact>
                </div>
              </div>
            </div>
          </div>
          {completion.missing.length > 0 && (
            <div className="rounded-xl bg-warning/10 p-5 lg:w-72">
              <p className="text-sm font-semibold">Complete your profile</p>
              <p className="mb-3 text-xs text-muted-foreground">Complete profiles get noticed first by recruiters.</p>
              <ul className="space-y-2 text-sm">
                {completion.missing.slice(0, 4).map((m) => (
                  <li key={m} className="flex items-center justify-between gap-2">
                    <span className="truncate">{m}</span>
                    <Link href={FIX[m] ?? "#top"} className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary shadow-sm hover:underline">Add</Link>
                  </li>
                ))}
              </ul>
              {completion.missing.length > 4 && <p className="mt-2 text-xs text-muted-foreground">and {completion.missing.length - 4} more</p>}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        {/* ───── Quick links ───── */}
        <aside className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <h2 className="mb-2 font-semibold">Quick links</h2>
            <nav aria-label="Profile sections">
              <ul className="text-sm">
                {quickLinks.map((l) => (
                  <li key={l.id}>
                    <a href={`#${l.id}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                      {l.label}
                      {!l.done && <span className="text-xs font-semibold text-primary">Add</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </Card>
        </aside>

        <div className="space-y-6">
          {/* ───── Personal ───── */}
          <Section id="personal" title="Personal details" description="Your name, photo, location and contact details." action={<EditDialog title="Personal details" wide><PersonalForm p={plain} /></EditDialog>}>
            <Facts items={[
              ["Full name", actor.name],
              ["Headline", p.headline],
              ["Date of birth", p.dateOfBirth && formatDate(p.dateOfBirth)],
              ["Gender", p.gender],
              ["Mobile", actor.phone && <>{actor.phone}<Verified ok={actor.phoneVerified} fix="/student/settings#mobile" /></>],
              ["Email", <>{actor.email}<Verified ok={actor.emailVerified} fix="/student/settings" /></>],
              ["Address", [p.addressLine, p.city, p.state, p.pincode].filter(Boolean).join(", ")],
              ["Country", p.country],
            ]} />
            <div>
              <div className="text-xs text-muted-foreground">About me</div>
              <p className="mt-0.5 whitespace-pre-line text-sm">{p.bio || <span className="text-muted-foreground">Tell recruiters about yourself: what you build, what you&apos;re learning and what you&apos;re looking for.</span>}</p>
            </div>
          </Section>

          {/* ───── Academic ───── */}
          <Section id="academic" title="Academic details" description="Institution, degree, branch, CGPA, graduation year and backlogs." action={<EditDialog title="Academic details" wide><AcademicForm p={plain} colleges={colleges} degrees={settings.masterDegrees} branches={settings.masterBranches} /></EditDialog>}>
            <Facts items={[
              ["Institution", institution && <>{institution} {p.collegeLinkStatus !== "NONE" && <Badge className="ml-1" variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus === "VERIFIED" ? "verified" : p.collegeLinkStatus.toLowerCase()}</Badge>}</>],
              ["Degree", p.degree],
              ["Branch / specialization", p.branch],
              ["Department / course", [p.department?.name, p.course?.name].filter(Boolean).join(" · ")],
              ["CGPA", p.cgpa != null && <>{p.cgpa} / 10 {p.academicVerifiedAt && <span title={`Verified by your college on ${formatDate(p.academicVerifiedAt)}`}><BadgeCheck className="ml-1 inline h-4 w-4 text-success" /></span>}</>],
              ["Graduation year", p.enrollmentYear && p.graduationYear ? `${p.enrollmentYear} – ${p.graduationYear}` : p.graduationYear],
              ["Active backlogs", p.activeBacklogs],
              ["Roll number", p.rollNumber],
              ["10th", p.percentage10 != null && `${p.percentage10}%`],
              ["12th / diploma", p.percentage12 != null && `${p.percentage12}%`],
            ]} />
            <Part title="Education history">
              <SectionEditor inline kind="education" label="Education" items={plain.educations} schema={educationSchema} empty="Add your school and any earlier degrees."
                fields={[{ name: "institution", label: "Institution", required: true, full: true }, { name: "degree", label: "Degree / class", required: true }, { name: "fieldOfStudy", label: "Field of study" }, { name: "startYear", label: "Start year", type: "number" }, { name: "endYear", label: "End year", type: "number" }, { name: "grade", label: "Grade / CGPA / %" }]}
                render={(e) => ({ title: `${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, subtitle: [e.institution, [e.startYear, e.endYear].filter(Boolean).join(" – "), e.grade].filter(Boolean).join(" · ") })} />
            </Part>
          </Section>

          {/* ───── Skills ───── */}
          <Section id="skills" title="Key skills" description="Technical skills and tools, with how good you are at each. Recruiters search and match on these."
            action={<EditDialog title="Key skills" description="Rate your proficiency honestly." wide add={p.skillDetails.length === 0}><SkillsEditor skills={plain.skillDetails} legacy={plain.skills} /></EditDialog>}>
            {p.skillDetails.length === 0 && p.skills.length === 0 ? <p className="text-sm text-muted-foreground">No skills added yet.</p> : (
              (["TECHNICAL", "TOOL"] as const).map((cat) => {
                const list = p.skillDetails.length ? p.skillDetails.filter((s) => s.category === cat) : cat === "TECHNICAL" ? p.skills.map((name) => ({ name, level: null })) : [];
                if (!list.length) return null;
                return (
                  <div key={cat}>
                    <div className="mb-2 text-xs text-muted-foreground">{cat === "TECHNICAL" ? "Technical skills" : "Tools"}</div>
                    <ul className="flex flex-wrap gap-2">
                      {list.map((s) => (
                        <li key={s.name} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm">
                          {s.name}{s.level && <span className="text-xs text-muted-foreground">· {humanize(s.level).toLowerCase()}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })
            )}
          </Section>

          {/* ───── Experience ───── */}
          <Section id="experience" title="Experience" description="Internships, jobs, projects, coding profiles and achievements.">
            <Part title="Internships & employment">
              <SectionEditor inline kind="experience" label="Experience" items={plain.experiences} schema={experienceSchema} empty="Add internships and jobs, with what you worked on."
                fields={[
                  { name: "kind", label: "Type", type: "select", options: [{ value: "INTERNSHIP", label: "Internship" }, { value: "EMPLOYMENT", label: "Employment (job)" }] },
                  { name: "title", label: "Role / designation", required: true }, { name: "company", label: "Company", required: true }, { name: "location", label: "Location" },
                  { name: "startDate", label: "Start date", type: "date" }, { name: "endDate", label: "End date", type: "date" }, { name: "current", label: "I currently work here", type: "checkbox" },
                  { name: "description", label: "What you did", type: "textarea", placeholder: "Responsibilities, technologies used, results" },
                ]}
                render={(e) => ({
                  title: <span className="flex flex-wrap items-center gap-2">{e.title}<Badge variant="secondary">{e.kind === "INTERNSHIP" ? "Internship" : "Employment"}</Badge></span>,
                  subtitle: [e.company, e.location].filter(Boolean).join(" · ") + (e.startDate ? ` · ${formatDate(e.startDate, "MMM yyyy")} – ${e.current ? "Present" : e.endDate ? formatDate(e.endDate, "MMM yyyy") : "?"} (${duration(new Date(e.startDate), e.current || !e.endDate ? null : new Date(e.endDate))})` : ""),
                  body: e.description,
                })} />
            </Part>
            <Part id="projects" title="Projects">
              <SectionEditor inline kind="project" label="Project" items={plain.projects} schema={projectSchema} empty="Add projects you've built. They also appear on your public portfolio."
                fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "description", label: "Description", type: "textarea" }, { name: "githubUrl", label: "Code (GitHub) URL", type: "url" }, { name: "liveUrl", label: "Live URL", type: "url" }, { name: "skills", label: "Skills used (comma separated)", full: true }, { name: "published", label: "Show on my public portfolio", type: "checkbox" }]}
                render={(pr) => ({
                  title: <span className="flex flex-wrap items-center gap-2">{pr.title}{!pr.published && <Badge variant="secondary">Hidden from portfolio</Badge>}</span>,
                  body: pr.description,
                  extra: (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {pr.skills.map((s: string) => <Badge key={s} variant="outline" className="font-normal">{s}</Badge>)}
                      {pr.githubUrl && <a href={pr.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Code2 className="h-3 w-3" /> Code</a>}
                      {pr.liveUrl && <a href={pr.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="h-3 w-3" /> Live</a>}
                    </div>
                  ),
                })} />
            </Part>
            <Part id="coding" title="Coding profiles" action={<EditDialog title="Coding profiles" description="LeetCode, Codeforces, CodeChef and more. Add a row for each." wide add={p.codingProfiles.length === 0}><CodingProfilesEditor profiles={plain.codingProfiles} /></EditDialog>}>
              {p.codingProfiles.length === 0 ? <p className="text-sm text-muted-foreground">Show your problem-solving record from LeetCode, Codeforces and others.</p> : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {p.codingProfiles.map((c) => {
                    const url = c.url ?? CODING_URL[c.platform]?.(c.handle);
                    return (
                      <li key={`${c.platform}-${c.handle}`} className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{c.platform}</div>
                          {url ? <a href={url} target="_blank" rel="noreferrer" className="block truncate text-sm text-primary hover:underline">@{c.handle}</a> : <div className="truncate text-sm text-muted-foreground">@{c.handle}</div>}
                        </div>
                        {c.rating != null && <div className="text-right"><div className="text-lg font-semibold leading-none">{c.rating}</div><div className="text-xs text-muted-foreground">rating</div></div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Part>
            <Part title="Achievements">
              <SectionEditor inline kind="achievement" label="Achievement" items={plain.achievements} schema={achievementSchema} empty="Hackathons, competitions, awards, scholarships."
                fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "date", label: "Date", type: "date" }, { name: "description", label: "Description", type: "textarea" }]}
                render={(a) => ({ title: a.title, subtitle: a.date && formatDate(a.date), body: a.description })} />
            </Part>
          </Section>

          {/* ───── Documents ───── */}
          <Section id="documents" title="Documents" description="Your resume, certificates and transcripts. Employers see a document only when you attach it to an application.">
            <Part id="resume" title="Resume" action={<Link href="/student/resumes" className="text-sm font-semibold text-primary hover:underline">Build from profile</Link>}>
              {resumes.length > 0 && (
                <ul className="mb-4 divide-y">
                  {resumes.map((r, i) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="rounded-lg bg-primary/10 p-2 text-primary"><FileText className="h-5 w-5" /></div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-medium"><span className="truncate">{r.name}</span>{r.isDefault && <Badge variant="success">Default</Badge>}</div>
                          <div className="text-xs text-muted-foreground">{r.source === "BUILDER" ? "Generated" : "Uploaded"} on {formatDate(r.createdAt)} · {r.mimeType === "application/pdf" ? "PDF" : "DOCX"} · {(r.size / 1024).toFixed(0)} KB</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {!r.isDefault && <ActionButton size="sm" variant="ghost" className="text-primary" action={setDefaultResumeAction.bind(null, r.id)}><Star /> Make default</ActionButton>}
                        <a href={resumeUrls[i]!.view} target="_blank" rel="noreferrer" aria-label={`View ${r.name}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/5 text-primary hover:bg-primary/10"><Eye className="h-4 w-4" /></a>
                        <a href={resumeUrls[i]!.download} aria-label={`Download ${r.name}`} className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/5 text-primary hover:bg-primary/10"><Download className="h-4 w-4" /></a>
                        <ActionButton size="icon" variant="ghost" className="rounded-full bg-destructive/5" aria-label={`Delete ${r.name}`} confirm="Delete this resume?" action={deleteResumeAction.bind(null, r.id)}><Trash2 className="text-destructive" /></ActionButton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <ResumeUpload first={resumes.length === 0} />
            </Part>
            <Part title="Certificates & transcripts">
              <DocumentsPanel docs={JSON.parse(JSON.stringify(documents))} />
            </Part>
            <Part title="Certifications">
              <SectionEditor inline kind="certification" label="Certification" items={plain.certifications} schema={certificationSchema} empty="Courses and certifications with a credential link."
                fields={[{ name: "name", label: "Name", required: true, full: true }, { name: "issuer", label: "Issued by" }, { name: "issuedOn", label: "Issued on", type: "date" }, { name: "credentialUrl", label: "Credential URL", type: "url", full: true }]}
                render={(c) => ({ title: c.name, subtitle: [c.issuer, c.issuedOn && formatDate(c.issuedOn, "MMM yyyy")].filter(Boolean).join(" · "), extra: c.credentialUrl && <a href={c.credentialUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View credential</a> })} />
            </Part>
          </Section>

          {/* ───── Links ───── */}
          <Section id="links" title="Links" description="LinkedIn, GitHub and your portfolio." action={<EditDialog title="Links" add={linkCount === 0}><LinksForm p={plain} /></EditDialog>}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {([["LinkedIn", p.linkedinUrl, Link2], ["GitHub", p.githubUrl, Code2], ["Website / portfolio", p.websiteUrl, Globe]] as const).map(([label, url, Icon]) => (
                <li key={label} className="flex items-center gap-3 rounded-lg border px-4 py-3">
                  <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">{label}</div>
                    {url ? <a href={url} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-primary hover:underline">{url.replace(/^https?:\/\/(www\.)?/, "")}</a> : <div className="text-sm text-muted-foreground">Not added</div>}
                  </div>
                </li>
              ))}
              <li className="flex items-center gap-3 rounded-lg border px-4 py-3">
                <Globe className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted-foreground">Logixa portfolio</div>
                  {p.portfolioPublished && p.portfolioSlug
                    ? <a href={`/p/${p.portfolioSlug}`} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-primary hover:underline">{`${env.appUrl.replace(/^https?:\/\//, "")}/p/${p.portfolioSlug}`}</a>
                    : <div className="text-sm text-muted-foreground">Not published</div>}
                </div>
                <Link href="/student/portfolio" className="shrink-0 text-xs font-semibold text-primary hover:underline">Manage</Link>
              </li>
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

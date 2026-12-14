import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BadgeCheck, Briefcase, CalendarClock, CheckCircle2, ChevronDown, Code2, Download, Eye, FileText, Globe, Link2, Mail, MapPin, Phone, Star, Trash2, Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getActor } from "@/lib/auth/current";
import { profileCompletion } from "@/lib/services/student";
import { MIN_SKILLS, MIN_PROJECTS, type StrengthSection, type StrengthSectionId } from "@/lib/profile-strength";
import { getAllSettings } from "@/lib/services/settings";
import { assetUrl, privateUrl } from "@/lib/storage";
import { deleteResumeAction, setDefaultResumeAction } from "@/server/actions/student";
import { Badge } from "@/components/ui/badge";
import { HatchBar } from "@/components/ui/misc";
import { TabsContent } from "@/components/ui/tabs";
import { ActionButton } from "@/components/app/action-button";
import { cn, formatDate, humanize, initials, schoolScore } from "@/lib/utils";
import { EditDialog } from "./edit-dialog";
import { AcademicForm, LinksForm, PersonalForm } from "./forms";
import { CodingProfilesEditor, SkillsEditor } from "./skills";
import { DocumentsPanel } from "./documents";
import { PhotoButton, ResumeUpload } from "./uploads";
import { ProfileTabs } from "./profile-tabs";
import { OptOutToggle } from "./opt-out";
import { AchievementList, CertificationList, EducationList, ExperienceList, ProjectList } from "./sections";

/** Old ?tab= links (notifications, emails) land on the matching section. */
const TAB_SECTION: Record<string, string> = { personal: "personal", academic: "academic", education: "academic", skills: "skills", experience: "experience", certifications: "documents", achievements: "experience", documents: "documents" };

/** Which tab holds each section (for #section links). */
const SECTION_TAB: Record<string, string> = {
  top: "overview", personal: "overview", academic: "academic", skills: "skills", coding: "skills",
  experience: "experience", projects: "experience", documents: "documents", resume: "documents", "required-documents": "documents", links: "links",
};

/** Where a profile strength section is filled in (the element its link opens). */
const SECTION_ANCHOR: Record<StrengthSectionId, string> = {
  personal: "personal", academic: "academic", skills: "skills", experience: "experience", projects: "projects",
  coding: "coding", resume: "resume", documents: "required-documents", links: "links",
};

/** Progress bar colour: green done, navy partly filled, grey not started, red for missing optional documents (a reminder). */
const BAR_TONE: Record<StrengthSection["status"], "teal" | "navy" | "grey" | "rose"> = { done: "teal", partial: "navy", empty: "grey", reminder: "rose" };
function sectionHint(s: StrengthSection) {
  if (s.note === "Fresher") return "Experience: fresher (not counted in your profile strength)";
  if (s.optional) return `${s.label}: optional, not counted in your profile strength${s.done ? "" : ". Add when you can"}`;
  return s.missing.length ? `${s.label} ${s.percent}% · still to add: ${s.missing.join(", ")}` : `${s.label}: complete`;
}

const CODING_URL: Record<string, (h: string) => string> = {
  LeetCode: (h) => `https://leetcode.com/u/${h}`, Codeforces: (h) => `https://codeforces.com/profile/${h}`, CodeChef: (h) => `https://www.codechef.com/users/${h}`,
  HackerRank: (h) => `https://www.hackerrank.com/profile/${h}`, HackerEarth: (h) => `https://www.hackerearth.com/@${h}`, GeeksforGeeks: (h) => `https://www.geeksforgeeks.org/user/${h}`,
  AtCoder: (h) => `https://atcoder.jp/users/${h}`, Kaggle: (h) => `https://www.kaggle.com/${h}`,
};

const JOINING: Record<string, string> = { IMMEDIATE: "Can join immediately", AFTER_GRADUATION: "Joins after graduation", NOTICE_PERIOD: "Joins after notice period" };
const lakhs = (rupees: number) => +(rupees / 100_000).toFixed(2);

/** A section inside a tab: title, optional description and action (Edit / Add), then its content. */
function Section({ id, title, description, action, children }: { id: string; title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="panel scroll-mt-28">
      <div className="flex items-start justify-between gap-3 border-b px-6 py-5">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-6 px-6 py-5">{children}</div>
    </section>
  );
}

/** A part of a section, with its own heading (and anchor). */
function Part({ id, title, action, children }: { id?: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-28 border-t pt-5 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Label / value tiles; empty values show a muted dash. */
function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-2xl bg-muted/70 px-4 py-3">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 break-words text-sm font-medium">{value === null || value === undefined || value === "" || value === false ? <span className="font-normal text-muted-foreground">—</span> : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function InfoRow({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </div>
  );
}
const Verified = ({ ok, fix }: { ok: boolean; fix: string }) =>
  ok ? <CheckCircle2 aria-label="verified" className="ml-1.5 inline h-4 w-4 shrink-0 fill-success text-card" /> : <Link href={fix} className="ml-2 text-xs font-semibold text-brand-teal hover:underline">Verify</Link>;
const AddLink = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="font-medium text-brand-teal hover:underline">{children}</Link>;

function age(dob: Date) {
  const now = new Date();
  return now.getFullYear() - dob.getFullYear() - (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = (await getActor())!;
  const { tab } = await searchParams;
  if (tab === "preferences") redirect("/student/preferences");
  if (tab) redirect(`/student/profile#${TAB_SECTION[tab] ?? "top"}`);
  const studentId = actor.studentId!;
  // A new student lands here straight after sign-up; once they have seen it, later sign-ins open Find Jobs.
  await db.user.updateMany({ where: { id: actor.id, onboardedAt: null }, data: { onboardedAt: new Date() } });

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
      select: { id: true, name: true, city: true, state: true, country: true, universityAffiliation: true },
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
  const place = [p.city, p.state, p.country].filter(Boolean).join(", ");
  const years = Number(p.totalExperienceYears ?? 0);
  const salary = p.expectedSalaryMin == null ? null
    : p.expectedSalaryMax != null && p.expectedSalaryMax !== p.expectedSalaryMin ? `₹${lakhs(p.expectedSalaryMin)} – ${lakhs(p.expectedSalaryMax)} LPA` : `₹${lakhs(p.expectedSalaryMin)} LPA`;
  const availability = p.availability === "FROM_DATE" ? (p.availableFrom ? `Available from ${formatDate(p.availableFrom)}` : "Available from a set date")
    : p.availability ? JOINING[p.availability] ?? humanize(p.availability) : null;
  const linkCount = [p.linkedinUrl, p.githubUrl, p.websiteUrl].filter(Boolean).length;
  const who = [p.gender, p.dateOfBirth && `${age(p.dateOfBirth)} years`].filter(Boolean).join(", ");

  // Each missing item of the counted sections links to where it's filled in (the mobile number lives in Settings).
  const todo = completion.sections.filter((s) => s.counted).flatMap((s) => s.missing.map((m) => ({ key: `${s.id}-${m}`, label: m, href: m === "Mobile number" ? "/student/settings#mobile" : `#${SECTION_ANCHOR[s.id]}`, open: m !== "Mobile number" })));
  const defaultResume = resumes.length ? { r: resumes[0]!, urls: resumeUrls[0]! } : null;

  return (
    <div id="top" className="grid scroll-mt-28 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[22.5rem_minmax(0,1fr)]">
      <h1 className="sr-only">My Profile</h1>

      {/* ───── Left: identity, basic information, profile strength ───── */}
      <aside className="space-y-3 xl:sticky xl:top-24 xl:self-start">
        <div className="panel p-2">
          <div className="relative flex min-h-[13.5rem] overflow-hidden rounded-[1.4rem] bg-secondary/80">
            <div className="relative z-10 flex min-w-0 flex-1 flex-col p-5">
              <h2 className="break-words font-display text-[1.9rem] font-medium leading-[1.1] tracking-tight">{actor.name}</h2>
              {who && <p className="mt-1 text-xs text-muted-foreground">{who}</p>}
              {p.degree && <span className="mt-3 w-fit max-w-full truncate rounded-full bg-card px-3 py-1.5 text-xs font-medium shadow-sm">{p.degree}{p.branch ? ` · ${p.branch}` : ""}</span>}
              {institution && <p className="mt-auto pt-3 text-xs text-muted-foreground">{institution}</p>}
            </div>
            <div aria-hidden="true" className="ml-5 w-[8.5rem] shrink-0" />
            <div className="absolute bottom-[10px] right-[10px] top-[10px] w-[8.5rem] overflow-hidden rounded-[1.4rem] bg-primary/10">
              {avatar
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={avatar} alt={actor.name} className="h-full w-full object-cover" />
                : <span className="flex h-full w-full items-center justify-center font-display text-4xl font-semibold text-primary">{initials(actor.name)}</span>}
              <PhotoButton hasPhoto={!!avatar} avatarUrl={avatar} />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-4">
            <div className="min-w-0">
              <div className="truncate font-medium">{p.headline || <span className="text-muted-foreground">Add a headline</span>}</div>
              <div className="text-xs text-muted-foreground">{years > 0 ? `${years} year${years === 1 ? "" : "s"} of experience` : "Fresher"} · updated {formatDate(p.updatedAt)}</div>
            </div>
            <div className="flex shrink-0 gap-2">
              <EditDialog title="Personal details" iconOnly wide><PersonalForm p={plain} /></EditDialog>
              <Link href="/student/portfolio" aria-label="Public portfolio" title="Public portfolio" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-teal text-white shadow-sm transition-transform hover:scale-105"><Globe className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>

        <details className="panel group" open>
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
            Basic information
            <span className="icon-btn h-9 w-9 transition-transform group-open:rotate-180"><ChevronDown /></span>
          </summary>
          <div className="space-y-3 px-5 pb-5 text-sm">
            <InfoRow icon={MapPin}>{place || <AddLink href="#personal">Add location</AddLink>}</InfoRow>
            <InfoRow icon={Phone}>{actor.phone ? <>{actor.phone}<Verified ok={actor.phoneVerified} fix="/student/settings#mobile" /></> : <AddLink href="/student/settings#mobile">Add mobile number</AddLink>}</InfoRow>
            <InfoRow icon={Mail}>{actor.email}<Verified ok={actor.emailVerified} fix="/student/settings" /></InfoRow>
            <InfoRow icon={CalendarClock}>{availability ?? <AddLink href="/student/preferences">Add when you can join</AddLink>}</InfoRow>
            <InfoRow icon={Wallet}>{salary ? `${salary} expected` : <AddLink href="/student/preferences">Add expected salary</AddLink>}</InfoRow>
            <InfoRow icon={Briefcase}>{years > 0 ? `${years} year${years === 1 ? "" : "s"} experience` : "Fresher"}</InfoRow>
          </div>
        </details>

        <div className="panel flex items-center justify-between px-5 py-4">
          <div>
            <div className="font-medium">Profile strength</div>
            <div className="text-xs text-muted-foreground">{completion.done === completion.counted ? "Every section is complete" : `${completion.done} of ${completion.counted} sections complete`}</div>
          </div>
          <div className="text-right"><div className="font-display text-3xl font-medium tabular-nums leading-none">{completion.percent}%</div><div className="mt-1 text-[11px] text-muted-foreground">Complete</div></div>
        </div>

        <nav aria-label="Profile sections" className="panel space-y-1.5 p-2">
          {completion.sections.map((s) => (
            <a key={s.id} href={`#${SECTION_ANCHOR[s.id]}`} data-open-form="" title={sectionHint(s)}
              className="group flex items-center gap-2 rounded-full p-1 transition-colors hover:bg-muted">
              <span className="flex w-[7.5rem] shrink-0 items-center justify-between gap-1 rounded-full bg-card px-3 py-1.5 text-xs font-medium shadow-sm ring-1 ring-black/[0.05]">
                {s.label}
                <span className={cn("flex items-center gap-1 text-[11px]", s.done ? "text-brand-teal" : s.status === "reminder" ? "text-destructive" : "text-muted-foreground")}><span className="h-1.5 w-1.5 rounded-full bg-current" />{s.done ? "Done" : "Add"}</span>
              </span>
              <HatchBar value={s.status === "reminder" ? 22 : s.done && !s.total ? 100 : s.percent} tone={BAR_TONE[s.status]} className="h-8 flex-1 bg-transparent" label={sectionHint(s)} />
              <span className={cn("w-12 shrink-0 pr-1 text-right text-[11px] font-medium tabular-nums", s.done ? "text-brand-teal" : "text-muted-foreground")}>{s.optional ? "Optional" : `${s.percent}%`}</span>
            </a>
          ))}
        </nav>
      </aside>

      {/* ───── Right: tabs ───── */}
      <div className="min-w-0">
        <ProfileTabs
          sectionTab={SECTION_TAB}
          tabs={[{ value: "overview", label: "Overview" }, { value: "academic", label: "Academic" }, { value: "skills", label: "Skills" }, { value: "experience", label: "Experience" }, { value: "documents", label: "Documents" }, { value: "links", label: "Links" }]}
        >
          <TabsContent value="overview" className="space-y-5">
            {todo.length > 0 && (
              <div className="panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
                <div className="sm:w-56">
                  <div className="font-display text-lg font-semibold">Complete your profile</div>
                  <p className="text-sm text-muted-foreground">Complete profiles get noticed first by recruiters.</p>
                </div>
                <ul className="flex flex-1 flex-wrap gap-2">
                  {todo.slice(0, 8).map((m) => (
                    <li key={m.key}><Link href={m.href} data-open-form={m.open ? "" : undefined} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-muted px-3.5 text-sm transition-colors hover:bg-brand-teal hover:text-white"><span className="h-1.5 w-1.5 rounded-full bg-current" />{m.label}</Link></li>
                  ))}
                </ul>
              </div>
            )}
            <Section id="personal" title="Personal details" description="Your name, photo, location and contact details." action={<EditDialog title="Personal details" wide section="personal"><PersonalForm p={plain} /></EditDialog>}>
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">About me</div>
                <p className="whitespace-pre-line text-[15px] leading-relaxed">{p.bio || <span className="text-muted-foreground">Tell recruiters about yourself: what you build, what you&apos;re learning and what you&apos;re looking for.</span>}</p>
              </div>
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
            </Section>
          </TabsContent>

          <TabsContent value="academic">
            <Section id="academic" title="Academic details" description="Institution, degree, branch, CGPA, graduation year, backlogs and your 10th / 12th scores." action={<EditDialog title="Academic details" wide focusDialog section="academic"><AcademicForm p={plain} colleges={colleges} degrees={settings.masterDegrees} branches={settings.masterBranches} /></EditDialog>}>
              <Facts items={[
                ["Institution", institution && <>{institution} {p.collegeLinkStatus !== "NONE" && <Badge className="ml-1" variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus === "VERIFIED" ? "verified" : p.collegeLinkStatus.toLowerCase()}</Badge>}</>],
                ["Degree", p.degree],
                ["Branch / specialization", p.branch],
                ["CGPA", p.cgpa != null && <>{p.cgpa} / 10 {p.academicVerifiedAt && <span title={`Verified by your college on ${formatDate(p.academicVerifiedAt)}`}><BadgeCheck className="ml-1 inline h-4 w-4 text-success" /></span>}</>],
                ["Graduation year", p.graduationYear],
                ["Active backlogs", p.activeBacklogs],
                ["10th", schoolScore(p.percentage10)],
                ["12th / diploma", schoolScore(p.percentage12)],
              ]} />
              <Part title="Education history">
                <EducationList items={plain.educations} />
              </Part>
            </Section>
          </TabsContent>

          <TabsContent value="skills" className="space-y-5">
            <Section id="skills" title="Key skills" description={`Technical skills and tools, with how good you are at each. Recruiters search and match on these. Add at least ${MIN_SKILLS}.`}
              action={<EditDialog title="Key skills" description={`Add at least ${MIN_SKILLS} skills and rate your proficiency honestly.`} wide add={p.skillDetails.length === 0} section="skills"><SkillsEditor skills={plain.skillDetails} legacy={plain.skills} /></EditDialog>}>
              {p.skillDetails.length === 0 && p.skills.length === 0 ? <p className="text-sm text-muted-foreground">No skills added yet.</p> : (
                (["TECHNICAL", "TOOL"] as const).map((cat) => {
                  const list = p.skillDetails.length ? p.skillDetails.filter((s) => s.category === cat) : cat === "TECHNICAL" ? p.skills.map((name) => ({ name, level: null })) : [];
                  if (!list.length) return null;
                  return (
                    <div key={cat}>
                      <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{cat === "TECHNICAL" ? "Technical skills" : "Tools"}</div>
                      <ul className="flex flex-wrap gap-2">
                        {list.map((s) => (
                          <li key={s.name} className="inline-flex h-9 items-center gap-2 rounded-full bg-muted pl-4 pr-1.5 text-sm font-medium">
                            {s.name}
                            {s.level ? <span className="rounded-full bg-card px-2.5 py-1 text-[11px] font-medium text-brand-teal">{humanize(s.level)}</span> : <span className="w-1.5" />}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </Section>
            <Section id="coding" title="Coding profiles" description="Optional. Your problem-solving record from LeetCode, Codeforces and others."
              action={<EditDialog title="Coding profiles" description="LeetCode, Codeforces, CodeChef and more. Add a row for each." wide add={p.codingProfiles.length === 0} section="coding"><CodingProfilesEditor profiles={plain.codingProfiles} /></EditDialog>}>
              {p.codingProfiles.length === 0 ? <p className="text-sm text-muted-foreground">No coding profiles yet. This section is optional.</p> : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {p.codingProfiles.map((c) => {
                    const url = c.url ?? CODING_URL[c.platform]?.(c.handle);
                    return (
                      <li key={`${c.platform}-${c.handle}`} className="flex items-center justify-between gap-3 rounded-2xl bg-muted/70 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary"><Code2 className="h-4 w-4" /></span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">{c.platform}</div>
                            {url ? <a href={url} target="_blank" rel="noreferrer" className="block truncate text-sm text-brand-teal hover:underline">@{c.handle}</a> : <div className="truncate text-sm text-muted-foreground">@{c.handle}</div>}
                          </div>
                        </div>
                        {c.rating != null && <div className="text-right"><div className="font-display text-xl font-semibold leading-none">{c.rating}</div><div className="text-[11px] text-muted-foreground">rating</div></div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
          </TabsContent>

          <TabsContent value="experience">
            <Section id="experience" title="Experience" description="Internships, jobs, projects and achievements.">
              <Part title="Internships & employment">
                {p.experiences.length === 0 && <div className="mb-3"><OptOutToggle field="fresher" checked={!!p.fresher} label="I'm a fresher" hint="No internships or jobs yet. You can still add them later." /></div>}
                <ExperienceList items={plain.experiences} />
              </Part>
              <Part id="projects" title="Projects">
                <p className="mb-3 text-sm text-muted-foreground">Add at least {MIN_PROJECTS} projects, each with a title, a description and the skills used.</p>
                <ProjectList items={plain.projects} />
              </Part>
              <Part title="Achievements">
                <AchievementList items={plain.achievements} />
              </Part>
            </Section>
          </TabsContent>

          <TabsContent value="documents">
            <Section id="documents" title="Documents" description="Employers see a document only when you attach it to an application."
              action={defaultResume && (
                <div className="flex gap-2">
                  <a href={defaultResume.urls.view} target="_blank" rel="noreferrer" aria-label="View default resume" title="View default resume" className="icon-btn"><Eye /></a>
                  <a href={defaultResume.urls.download} aria-label="Download default resume" title="Download default resume" className="icon-btn"><Download /></a>
                </div>
              )}>
              <Part id="resume" title="Resume" action={<Link href="/student/resumes" className="text-sm font-semibold text-brand-teal hover:underline">Build from profile</Link>}>
                {resumes.length > 0 && (
                  <ul className="mb-4 divide-y">
                    {resumes.map((r, i) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card text-primary"><FileText className="h-[18px] w-[18px]" /></span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="truncate">{r.name}</span>{r.isDefault && <Badge variant="teal">Default</Badge>}</div>
                            <div className="text-xs text-muted-foreground">{r.source === "BUILDER" ? "Generated" : "Uploaded"} on {formatDate(r.createdAt)} · {r.mimeType === "application/pdf" ? "PDF" : "DOCX"} · {(r.size / 1024).toFixed(0)} KB</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!r.isDefault && <ActionButton size="sm" variant="outline" className="h-9" action={setDefaultResumeAction.bind(null, r.id)}><Star /> Make default</ActionButton>}
                          <a href={resumeUrls[i]!.view} target="_blank" rel="noreferrer" aria-label={`View ${r.name}`} className="icon-btn h-9 w-9"><Eye /></a>
                          <a href={resumeUrls[i]!.download} aria-label={`Download ${r.name}`} className="icon-btn h-9 w-9"><Download /></a>
                          <ActionButton size="icon" variant="outline" className="h-9 w-9 hover:border-destructive/40 hover:bg-destructive/5" aria-label={`Delete ${r.name}`} confirm="Delete this resume?" action={deleteResumeAction.bind(null, r.id)}><Trash2 className="text-destructive" /></ActionButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <ResumeUpload first={resumes.length === 0} />
              </Part>
              <Part id="required-documents" title="Certificates & transcripts">
                <p className="mb-3 text-sm text-muted-foreground">Optional: mark sheets, certificates and ID proof don&apos;t change your profile strength, but recruiters may ask for them.</p>
                <DocumentsPanel docs={JSON.parse(JSON.stringify(documents))} />
              </Part>
              <Part title="Certifications">
                <CertificationList items={plain.certifications} />
              </Part>
            </Section>
          </TabsContent>

          <TabsContent value="links">
            <Section id="links" title="Links" description="Your LinkedIn profile is required; GitHub and a website are optional but must be valid." action={<EditDialog title="Links" add={linkCount === 0} section="links"><LinksForm p={plain} /></EditDialog>}>
              <ul className="grid gap-3 sm:grid-cols-2">
                {([["LinkedIn", p.linkedinUrl, Link2], ["GitHub", p.githubUrl, Code2], ["Website / portfolio", p.websiteUrl, Globe]] as const).map(([label, url, Icon]) => (
                  <li key={label} className="flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary"><Icon className="h-4 w-4" /></span>
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">{label}</div>
                      {url ? <a href={url} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-brand-teal hover:underline">{url.replace(/^https?:\/\/(www\.)?/, "")}</a> : <div className="text-sm text-muted-foreground">Not added</div>}
                    </div>
                  </li>
                ))}
                <li className="flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white"><Globe className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-muted-foreground">Logixa portfolio</div>
                    {p.portfolioPublished && p.portfolioSlug
                      ? <a href={`/p/${p.portfolioSlug}`} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-brand-teal hover:underline">{`${env.appUrl.replace(/^https?:\/\//, "")}/p/${p.portfolioSlug}`}</a>
                      : <div className="text-sm text-muted-foreground">Not published</div>}
                  </div>
                  <Link href="/student/portfolio" className="shrink-0 text-xs font-semibold text-primary hover:underline">Manage</Link>
                </li>
              </ul>
            </Section>
          </TabsContent>
        </ProfileTabs>
      </div>
    </div>
  );
}

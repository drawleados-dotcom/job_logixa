import type { InstitutionReview } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BadgeCheck, Briefcase, CalendarClock, CheckCircle2, ChevronDown, Mail, MapPin, Phone, Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requirePortal } from "@/lib/auth/current";
import { profileCompletion } from "@/lib/services/student";
import { getJobPreferences } from "@/lib/services/jobs";
import { MIN_SKILLS, MIN_PROJECTS, type StrengthSectionId } from "@/lib/profile-strength";
import { profileLinks } from "@/lib/profile-links";
import { degreeBranches, getAllSettings } from "@/lib/services/settings";
import { assetUrl } from "@/lib/storage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { LinkIcon } from "@/components/app/link-icon";
import { formatDate, humanize, schoolScore } from "@/lib/utils";
import { EditDialog } from "./edit-dialog";
import { AcademicForm, LinksForm, PersonalForm } from "./forms";
import { SkillsEditor } from "./skills";
import { PreferencesForm } from "./preferences-form";
import { ProfileCard } from "./profile-card";
import { ProfileTabs } from "./profile-tabs";
import { ShareCard } from "./share-card";
import { StrengthRing } from "./strength-ring";
import { SetupButton, SetupDialog, type SetupStep } from "./setup-dialog";
import { OptOutToggle } from "./opt-out";
import { AchievementList, CertificationList, EducationList, ExperienceList, ProjectList } from "./sections";

/** Old ?tab= links (notifications, emails) land on the matching section. */
const TAB_SECTION: Record<string, string> = { personal: "personal", academic: "academic", education: "academic", skills: "skills", experience: "experience", certifications: "experience", achievements: "experience", preferences: "preferences" };

/** Which tab holds each section (for #section links). */
const SECTION_TAB: Record<string, string> = {
  top: "overview", personal: "overview", academic: "academic", skills: "skills",
  experience: "experience", projects: "experience", certifications: "experience", achievements: "experience", links: "links", preferences: "preferences",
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

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string; setup?: string }> }) {
  const actor = await requirePortal("STUDENT");
  const { tab, setup } = await searchParams;
  if (tab) redirect(`/student/profile#${TAB_SECTION[tab] ?? "top"}`);
  const studentId = actor.studentId!;
  // A new student lands here straight after sign-up; once they have seen it, later sign-ins open the dashboard.
  await db.user.updateMany({ where: { id: actor.id, onboardedAt: null }, data: { onboardedAt: new Date() } });

  const [p, colleges, completion, settings, avatar, jobPrefs] = await Promise.all([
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
    assetUrl(actor.avatarKey),
    getJobPreferences(actor),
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
  const links = profileLinks(p);
  const addedLinks = links.filter((l) => l.url);

  // The "Complete your profile" popup, opened for new students: the same forms, one section at a time.
  const setupForms: Partial<Record<StrengthSectionId, Pick<SetupStep, "title" | "description" | "kind" | "node">>> = {
    personal: { title: "Personal details", description: "A headline and a few lines about you are the first things recruiters read.", kind: "form", node: <PersonalForm p={plain} /> },
    academic: { title: "Academic details", description: "Employers filter on your marks, so add them to be matched to jobs.", kind: "form", node: <AcademicForm p={plain} colleges={colleges} degrees={settings.masterDegrees} branches={degreeBranches(settings)} /> },
    skills: { title: "Key skills", description: `Add at least ${MIN_SKILLS} skills and rate your proficiency honestly.`, kind: "form", node: <SkillsEditor skills={plain.skillDetails} legacy={plain.skills} /> },
    experience: {
      title: "Experience", description: "Add your internships and jobs, or tell us you're a fresher.", kind: "list",
      node: <>{p.experiences.length === 0 && <div className="mb-3"><OptOutToggle field="fresher" checked={!!p.fresher} label="I'm a fresher" hint="No internships or jobs yet. You can still add them later." /></div>}<ExperienceList items={plain.experiences} /></>,
    },
    projects: { title: "Projects", description: `Add at least ${MIN_PROJECTS} projects, each with a title, a description and the skills used.`, kind: "list", node: <ProjectList items={plain.projects} /> },
    links: { title: "Links", description: "All optional. Add the ones you want recruiters to see.", kind: "form", node: <LinksForm p={plain} /> },
  };
  const setupSteps: SetupStep[] = completion.sections.flatMap((s) => {
    const form = setupForms[s.id];
    const missing = s.missing.filter((m) => m !== "Mobile number"); // added in Settings
    return form ? [{ id: s.id, label: s.label, done: missing.length === 0, missing, ...form }] : [];
  });

  return (
    <div id="top" className="grid scroll-mt-28 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[22.5rem_minmax(0,1fr)]">
      <h1 className="sr-only">My profile</h1>
      <SetupDialog steps={setupSteps} percent={completion.percent} auto={setup === "1"} />

      {/* ───── Full width, above the profile card and the tabs: profile strength, with the popup for what's missing ───── */}
      {/* Gone while Career Readiness is switched off (AI Control Center). */}
      {settings.aiReadiness && <section aria-labelledby="strength" className="panel p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="flex items-center gap-4">
            <StrengthRing percent={completion.percent} />
            <div>
              <h2 id="strength" className="font-display text-lg font-semibold tracking-tight">Profile completion</h2>
              <p className="text-sm text-muted-foreground">{completion.percent < 100 ? "Complete profiles get noticed first by recruiters." : "Your profile is complete."}</p>
            </div>
          </div>
          {/* The popup covers everything except the mobile number, which is verified in Settings. */}
          {setupSteps.some((s) => !s.done) ? <SetupButton>Fill in what&apos;s missing</SetupButton>
            : completion.percent < 100 && <Button asChild size="sm"><Link href="/student/settings#mobile">Add your mobile number</Link></Button>}
        </div>
      </section>}

      {/* ───── Left: identity, basic information ───── */}
      <aside className="space-y-3 xl:sticky xl:top-24 xl:self-start">
        <ProfileCard p={p} name={actor.name} avatar={avatar} plain={plain} linksHref="#links" />

        <details className="panel group" open>
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
            Basic information
            <span className="icon-btn h-9 w-9 transition-transform group-open:rotate-180"><ChevronDown /></span>
          </summary>
          <div className="space-y-3 px-5 pb-5 text-sm">
            <InfoRow icon={MapPin}>{place || <AddLink href="#personal">Add location</AddLink>}</InfoRow>
            <InfoRow icon={Phone}>{actor.phone ? <>{actor.phone}<Verified ok={actor.phoneVerified} fix="/student/settings#mobile" /></> : <AddLink href="/student/settings#mobile">Add mobile number</AddLink>}</InfoRow>
            <InfoRow icon={Mail}>{actor.email}<Verified ok={actor.emailVerified} fix="/student/settings" /></InfoRow>
            <InfoRow icon={CalendarClock}>{availability ?? <AddLink href="#preferences">Add when you can join</AddLink>}</InfoRow>
            <InfoRow icon={Wallet}>{salary ? `${salary} expected` : <AddLink href="#preferences">Add expected salary</AddLink>}</InfoRow>
            <InfoRow icon={Briefcase}>{years > 0 ? `${years} year${years === 1 ? "" : "s"} experience` : "Fresher"}</InfoRow>
          </div>
        </details>
      </aside>

      {/* ───── Right: tabs ───── */}
      <div className="min-w-0">
        <ProfileTabs
          sectionTab={SECTION_TAB}
          tabs={[{ value: "overview", label: "Overview" }, { value: "academic", label: "Academic" }, { value: "skills", label: "Skills" }, { value: "experience", label: "Experience" }, { value: "links", label: "Links" }, { value: "preferences", label: "Job preferences" }]}
        >
          <TabsContent value="overview" className="space-y-5">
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
            <ShareCard published={p.portfolioPublished} slug={p.portfolioSlug} baseUrl={`${env.appUrl}/p/`} />
          </TabsContent>

          <TabsContent value="academic">
            <Section id="academic" title="Academic details" description="Institution, degree, branch, CGPA, graduation year, backlogs and your 10th / 12th scores." action={<EditDialog title="Academic details" wide focusDialog section="academic"><AcademicForm p={plain} colleges={colleges} degrees={settings.masterDegrees} branches={degreeBranches(settings)} /></EditDialog>}>
              <Facts items={[
                ["Institution", institution && <>{institution} {p.collegeLinkStatus !== "NONE" && <Badge className="ml-1" variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus === "VERIFIED" ? "verified" : p.collegeLinkStatus.toLowerCase()}</Badge>}{!p.collegeId && <NameReview review={p.collegeNameReview} kind="college" />}</>],
                ["University", p.university && <>{p.university}<NameReview review={p.universityReview} kind="university" /></>],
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
          </TabsContent>

          <TabsContent value="experience">
            <Section id="experience" title="Experience" description="Internships, jobs, projects, certifications and achievements.">
              <Part title="Internships & employment">
                {p.experiences.length === 0 && <div className="mb-3"><OptOutToggle field="fresher" checked={!!p.fresher} label="I'm a fresher" hint="No internships or jobs yet. You can still add them later." /></div>}
                <ExperienceList items={plain.experiences} />
              </Part>
              <Part id="projects" title="Projects">
                <p className="mb-3 text-sm text-muted-foreground">Add at least {MIN_PROJECTS} projects, each with a title, a description and the skills used.</p>
                <ProjectList items={plain.projects} />
              </Part>
              <Part id="certifications" title="Certifications">
                <CertificationList items={plain.certifications} />
              </Part>
              <Part id="achievements" title="Achievements">
                <AchievementList items={plain.achievements} />
              </Part>
            </Section>
          </TabsContent>

          <TabsContent value="links">
            <Section id="links" title="Links" description="All optional. Added links show in colour on your profile card." action={<EditDialog title="Links" add={addedLinks.length === 0} section="links"><LinksForm p={plain} /></EditDialog>}>
              <ul className="grid gap-3 sm:grid-cols-2">
                {links.map(({ id, label, url }) => (
                  <li key={id} className="flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3 sm:last:odd:col-span-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card"><LinkIcon id={id} className="h-[18px] w-[18px]" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-muted-foreground">{label}</div>
                      {url ? <a href={url} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-brand-teal hover:underline">{(url.startsWith("/") ? env.appUrl + url : url).replace(/^https?:\/\/(www\.)?/, "")}</a> : <div className="text-sm text-muted-foreground">Not added</div>}
                    </div>
                    {id === "portfolio" && <Link href="/student/portfolio" className="shrink-0 text-xs font-semibold text-primary hover:underline">Talentsphere portfolio</Link>}
                  </li>
                ))}
              </ul>
            </Section>
          </TabsContent>

          <TabsContent value="preferences">
            <Section id="preferences" title="Job preferences" description="Tell us what you're looking for. We use this to recommend the jobs that fit you.">
              <PreferencesForm
                matching={jobPrefs.matching}
                suggestions={jobPrefs.suggestions}
                prefs={{
                  preferredRoles: p.preferredRoles, preferredLocations: p.preferredLocations, skills: p.skills,
                  preferredWorkModes: p.preferredWorkModes, preferredJobTypes: p.preferredJobTypes ?? [],
                  totalExperienceYears: p.totalExperienceYears, expectedSalaryMin: p.expectedSalaryMin, expectedSalaryMax: p.expectedSalaryMax,
                  availability: p.availability, availableFrom: p.availableFrom?.toISOString() ?? null,
                }}
              />
            </Section>
          </TabsContent>
        </ProfileTabs>
      </div>
    </div>
  );
}

/** A typed college or university name that isn't in the list: waiting for an admin, or not approved. */
function NameReview({ review, kind }: { review: InstitutionReview | null; kind: "college" | "university" }) {
  if (review === "PENDING") return <Badge className="ml-1" variant="warning" title={`Not in our list yet: an admin will check this ${kind} name. Your account works meanwhile.`}>pending review</Badge>;
  if (review === "REJECTED") return <span className="mt-1 block text-xs text-destructive"><Badge className="mr-1" variant="destructive">not approved</Badge>Edit your academic details and choose your {kind} from the list, or type its full official name.</span>;
  return null;
}

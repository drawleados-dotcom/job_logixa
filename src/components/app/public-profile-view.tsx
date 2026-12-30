import Link from "next/link";
import { ArrowUpRight, Award, BadgeCheck, Briefcase, Code2, ExternalLink, FolderKanban, GraduationCap, MapPin, Paperclip, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { LinkIcon } from "@/components/app/link-icon";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { profileLinks } from "@/lib/profile-links";
import { withProjectUrls, type PublicProfileData } from "@/lib/services/student";
import { assetUrl } from "@/lib/storage";
import { cn, formatDate } from "@/lib/utils";

/** One hue, darker for a higher level. */
const LEVELS = [
  { id: "EXPERT", label: "Expert", color: "#01594f" },
  { id: "ADVANCED", label: "Advanced", color: "#029583" },
  { id: "INTERMEDIATE", label: "Intermediate", color: "#5cc2b5" },
  { id: "BEGINNER", label: "Beginner", color: "#b0ded8" },
] as const;

/** A link the student typed, if it is a web address. */
const webUrl = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

function Heading({ icon: Icon, id, children }: { icon: LucideIcon; id: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/[0.07] text-primary"><Icon aria-hidden="true" className="h-5 w-5" /></span>
      <h2 id={id} className="font-display text-lg font-semibold tracking-tight">{children}</h2>
    </div>
  );
}

/** The background of each project shown here, one colour each: the portfolio has every project. */
const PASTELS = ["bg-[#e3eefc]", "bg-[#e0f5ec]", "bg-[#fdeedd]", "bg-[#efe8fc]"];

const Nothing = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;

/** One thing in a section: an icon, a title (a link if there is one), a line under it and a description. */
function Entry({ icon: Icon, title, sub, href, children }: { icon: LucideIcon; title: string; sub?: string; href?: string | null; children?: string | null }) {
  return (
    <li className="flex gap-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-teal/10 text-brand-teal"><Icon aria-hidden="true" className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-sm font-medium">{href ? <a href={href} target="_blank" rel="noreferrer" className="hover:underline">{title}</a> : title}</h3>
        {sub && <p className="break-words text-xs text-muted-foreground">{sub}</p>}
        {children && <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{children}</p>}
      </div>
    </li>
  );
}

/**
 * A student's public profile: who they are, skills, experience, projects, certificates and achievements.
 * On its own page (/p/…), and on the candidate page an employer opens. `portfolioHref`: the portfolio
 * button's link, none when there is no portfolio to show. `heading`: the name's element (h1 on its own page).
 */
export async function PublicProfileView({ p, portfolioHref, heading = "h1" }: { p: PublicProfileData; portfolioHref: string | null; heading?: "h1" | "h2" }) {
  const projects = p.projects.slice(0, PASTELS.length);
  const [avatar, withUrls] = await Promise.all([assetUrl(p.user.avatarKey), Promise.all(projects.map(withProjectUrls))]);
  const images = withUrls.map((x) => x.coverUrl), files = withUrls.map((x) => x.evidence);
  const Name = heading;
  const institution = p.college?.name ?? p.collegeName;
  const links = profileLinks(p).filter((l) => l.url);
  const skills = p.skillDetails.length ? p.skillDetails : p.skills.map((name) => ({ name, level: null }));
  const levels = LEVELS.map((l) => ({ ...l, count: skills.filter((s) => s.level === l.id).length }));
  const rated = levels.reduce((n, l) => n + l.count, 0);
  const gap = levels.filter((l) => l.count).length > 1 ? 1.5 : 0;
  const arcs = levels.map((l, i) => ({ ...l, share: rated ? (l.count / rated) * 100 : 0, from: rated ? (levels.slice(0, i).reduce((n, x) => n + x.count, 0) / rated) * 100 : 0 })).filter((l) => l.count);

  const on = (d: Date | null) => (d ? formatDate(d, "MMM yyyy") : null);
  const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  // An internship completed on Logixa is already one of these: completing it adds an experience.
  const roles = p.experiences.map((x) => ({ key: x.id, title: x.title, sub: line(x.company, x.kind === "INTERNSHIP" ? "Internship" : null, x.location, [on(x.startDate), x.current ? "Present" : on(x.endDate)].filter(Boolean).join(" – ")) }));
  const certificates = [
    ...p.certifications.map((x) => ({ key: x.id, icon: Award, title: x.name, at: x.issuedOn, sub: line(x.issuer, on(x.issuedOn)), href: webUrl(x.credentialUrl) })),
    ...p.eventRegs.map((x) => ({ key: x.id, icon: GraduationCap, title: x.event.title, at: x.certificateIssuedAt, sub: line(x.event.org.name, on(x.certificateIssuedAt)), href: null })),
  ].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  const tiles = [
    { icon: FolderKanban, value: p.projects.length, one: "project", many: "projects", label: "Built" },
    { icon: Sparkles, value: skills.length, one: "skill", many: "skills", label: "Added" },
    { icon: Award, value: certificates.length, one: "certificate", many: "certificates", label: "Earned" },
    { icon: Briefcase, value: roles.length, one: "role", many: "roles", label: "Internships and jobs" },
  ];

  return (
    <div className="space-y-4">
      <section aria-label={p.user.name} className="panel overflow-hidden">
        <div aria-hidden="true" className="h-24 bg-gradient-to-r from-brand-teal/[0.08] via-primary/[0.08] to-primary/25" />
        <div className="px-5 pb-6 sm:px-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Avatar name={p.user.name} src={avatar} className="-mt-12 h-24 w-24 border-4 border-card bg-[hsl(var(--secondary))] text-2xl" />
            {portfolioHref && <Button asChild variant="outline"><Link href={portfolioHref}>View portfolio <ArrowUpRight /></Link></Button>}
          </div>
          <Name className="mt-3 break-words font-display text-3xl font-medium tracking-tight">{p.user.name}</Name>
          {p.headline && <p className="mt-1 text-[15px]">{p.headline}</p>}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {institution && <span className="inline-flex items-center gap-1.5"><GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0" />{institution}{p.collegeLinkStatus === "VERIFIED" && <BadgeCheck aria-label="verified" className="h-4 w-4 shrink-0 text-success" />}</span>}
            {p.city && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />{p.city}</span>}
          </div>
          {p.degree && <span className="mt-4 inline-block max-w-full rounded-full bg-primary/[0.07] px-3.5 py-1.5 text-xs font-medium text-primary">{line(p.degree, p.branch)}</span>}
          {p.bio && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed">{p.bio}</p>}
          {links.length > 0 && (
            <ul aria-label="Links" className="mt-5 flex flex-wrap gap-2">
              {links.map((l) => (
                <li key={l.id}><a href={l.url!} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full border bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted"><LinkIcon id={l.id} className="h-4 w-4" />{l.label}</a></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <ul aria-label="At a glance" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {tiles.map(({ icon: Icon, value, one, many, label }) => (
          <li key={one} className="rounded-3xl bg-[#fef1dc] p-5">
            <Icon aria-hidden="true" className={cn("h-7 w-7 text-warning", !value && "opacity-40")} />
            <p className="mt-4"><span className="font-display text-3xl font-semibold tabular-nums leading-none">{value}</span> <span className="text-sm">{value === 1 ? one : many}</span></p>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section aria-labelledby="skills" className="panel p-5 sm:p-7">
          <Heading icon={Code2} id="skills">Skills</Heading>
          {skills.length === 0 ? <Nothing>No skills added yet.</Nothing> : (
            <>
              {rated > 0 && (
                <div className="mb-5 flex flex-wrap items-center justify-center gap-5 sm:gap-7">
                  <div className="relative h-36 w-36 shrink-0">
                    <svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
                      {arcs.map((l) => <circle key={l.id} cx="50" cy="50" r="44" fill="none" stroke={l.color} strokeWidth="8" pathLength={100} strokeDasharray={`${l.share - gap} ${100 - l.share + gap}`} strokeDashoffset={-l.from} />)}
                    </svg>
                    <span className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-semibold leading-none tabular-nums">{rated}</span><span className="mt-1 text-xs text-muted-foreground">{rated === 1 ? "skill" : "skills"}</span></span>
                  </div>
                  <ul className="min-w-0 flex-[1_1_12rem] space-y-2">
                    {levels.map((l) => (
                      <li key={l.id} className={cn("flex h-9 items-center gap-2.5 rounded-full bg-muted/70 px-4 text-sm", !l.count && "text-muted-foreground")}>
                        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: l.color }} />
                        <span className="flex-1 font-medium">{l.label}</span><span className="tabular-nums">{l.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ul className={cn("flex flex-wrap gap-2", rated > 0 && "border-t pt-5")}>
                {skills.map((s) => <li key={s.name} className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium">{s.name}</li>)}
              </ul>
              {p.codingProfiles.length > 0 && (
                <ul className="mt-5 space-y-2 border-t pt-5 text-sm">
                  {p.codingProfiles.map((c) => <li key={c.platform} className="flex justify-between gap-4"><span className="font-medium">{c.platform}</span><span className="min-w-0 truncate text-muted-foreground">{line(c.handle, c.rating != null ? `rating ${c.rating}` : null)}</span></li>)}
                </ul>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="experience" className="panel p-5 sm:p-7">
          <Heading icon={Briefcase} id="experience">Experience</Heading>
          {roles.length === 0 ? <Nothing>No experience added yet.</Nothing> : (
            <ul className="space-y-5">{roles.map((x) => <Entry key={x.key} icon={Briefcase} title={x.title} sub={x.sub} />)}</ul>
          )}
        </section>

        <section aria-labelledby="projects" className="panel p-5 sm:p-7 lg:col-span-2">
          <Heading icon={FolderKanban} id="projects">Projects</Heading>
          {p.projects.length === 0 ? <Nothing>No projects added yet.</Nothing> : (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
              {projects.map((x, i) => (
                <li key={x.id} className={cn("flex flex-col overflow-hidden rounded-2xl", PASTELS[i])}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {images[i] && <img src={images[i]!} alt="" className="h-40 w-full object-cover" />}
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <h3 className="break-words font-medium">{x.title}</h3>
                    {x.description && <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/75">{x.description}</p>}
                    {[["Contribution", x.contribution], ["Outcome", x.outcome]].map(([label, text]) => text && <p key={label} className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/75"><b className="font-medium text-foreground">{label}:</b> {text}</p>)}
                    {x.skills.length > 0 && <ul aria-label="Skills used" className="mt-3 flex flex-wrap gap-1.5">{x.skills.map((s) => <li key={s} className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium">{s}</li>)}</ul>}
                    {(webUrl(x.githubUrl) || webUrl(x.liveUrl) || x.files.length > 0) && (
                      <div className="mt-auto flex flex-wrap gap-4 pt-4 text-sm font-medium text-primary">
                        {webUrl(x.githubUrl) && <a href={webUrl(x.githubUrl)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline"><Code2 aria-hidden="true" className="h-4 w-4" /> Code</a>}
                        {webUrl(x.liveUrl) && <a href={webUrl(x.liveUrl)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline"><ExternalLink aria-hidden="true" className="h-4 w-4" /> Live</a>}
                        {files[i]!.map((f) => <a key={f.key} href={f.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 hover:underline"><Paperclip aria-hidden="true" className="h-4 w-4 shrink-0" /> <span className="truncate">{f.name}</span></a>)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="certificates" className="panel p-5 sm:p-7">
          <Heading icon={Award} id="certificates">Certificates</Heading>
          {certificates.length === 0 ? <Nothing>No certificates added yet.</Nothing> : (
            <ul className="space-y-5">{certificates.map((x) => <Entry key={x.key} icon={x.icon} title={x.title} sub={x.sub} href={x.href} />)}</ul>
          )}
        </section>

        <section aria-labelledby="achievements" className="panel p-5 sm:p-7">
          <Heading icon={Trophy} id="achievements">Achievements</Heading>
          {p.achievements.length === 0 ? <Nothing>No achievements added yet.</Nothing> : (
            <ul className="space-y-5">{p.achievements.map((x) => <Entry key={x.id} icon={Trophy} title={x.title} sub={on(x.date) ?? undefined}>{x.description}</Entry>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}

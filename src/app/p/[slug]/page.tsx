import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Award, BadgeCheck, Briefcase, Code2, FolderKanban, GraduationCap, MapPin, Medal, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { LinkIcon } from "@/components/app/link-icon";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { profileLinks } from "@/lib/profile-links";
import { dayOf, profileActivity } from "@/lib/public-profile";
import { getPublicProfile } from "@/lib/services/student";
import { assetUrl } from "@/lib/storage";
import { cn, formatDate } from "@/lib/utils";
import { ActivityCalendar } from "./activity-calendar";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getPublicProfile((await params).slug);
  return { title: p ? `${p.user.name} – Profile` : "Profile", robots: { index: false } };
}

/** One hue, darker for a higher level. */
const LEVELS = [
  { id: "EXPERT", label: "Expert", color: "#01594f" },
  { id: "ADVANCED", label: "Advanced", color: "#029583" },
  { id: "INTERMEDIATE", label: "Intermediate", color: "#5cc2b5" },
  { id: "BEGINNER", label: "Beginner", color: "#b0ded8" },
] as const;

type ProfileBadge = { key: string; icon: LucideIcon; title: string; sub: string; href?: string | null };

function Heading({ icon: Icon, id, children }: { icon: LucideIcon; id: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/[0.07] text-primary"><Icon aria-hidden="true" className="h-5 w-5" /></span>
      <h2 id={id} className="font-display text-lg font-semibold tracking-tight">{children}</h2>
    </div>
  );
}

/** The student's public profile, for anyone with the link. The portfolio is its own page, /portfolio/…. */
export default async function PublicProfile({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPublicProfile((await params).slug);
  if (!p) notFound();
  const avatar = await assetUrl(p.user.avatarKey);
  const today = dayOf(new Date());
  const institution = p.college?.name ?? p.collegeName;
  const links = profileLinks(p).filter((l) => l.url);
  const skills = p.skillDetails.length ? p.skillDetails : p.skills.map((name) => ({ name, level: null }));
  const levels = LEVELS.map((l) => ({ ...l, count: skills.filter((s) => s.level === l.id).length }));
  const rated = levels.reduce((n, l) => n + l.count, 0);
  const gap = levels.filter((l) => l.count).length > 1 ? 1.5 : 0;
  const arcs = levels.map((l, i) => ({ ...l, share: rated ? (l.count / rated) * 100 : 0, from: rated ? (levels.slice(0, i).reduce((n, x) => n + x.count, 0) / rated) * 100 : 0 })).filter((l) => l.count);

  const on = (d: Date | null) => (d ? formatDate(d, "MMM yyyy") : null);
  const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  const badges: ProfileBadge[] = [
    ...(p.collegeLinkStatus === "VERIFIED" && institution ? [{ key: "college", icon: BadgeCheck, title: "College verified", sub: institution }] : []),
    ...p.internships.map((x) => ({ key: x.id, icon: Briefcase, title: `${x.title} internship completed`, sub: line(x.companyName, on(x.completedAt)) })),
    ...p.certifications.map((x) => ({ key: x.id, icon: Award, title: x.name, sub: line(x.issuer, on(x.issuedOn)) || "Certification", href: x.credentialUrl })),
    ...p.eventRegs.map((x) => ({ key: x.id, icon: GraduationCap, title: x.event.title, sub: line(x.event.org.name, on(x.certificateIssuedAt)) })),
    ...p.achievements.map((x) => ({ key: x.id, icon: Medal, title: x.title, sub: line("Achievement", on(x.date)) })),
  ];
  const tiles = [
    { icon: FolderKanban, value: p.projects.length, one: "project", many: "projects", label: "Built" },
    { icon: Sparkles, value: skills.length, one: "skill", many: "skills", label: "Added" },
    { icon: Award, value: p.certifications.length + p.eventRegs.length, one: "certificate", many: "certificates", label: "Earned" },
    { icon: Briefcase, value: p.experiences.length, one: "role", many: "roles", label: "Internships and jobs" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:py-10">
        <section aria-label={p.user.name} className="panel overflow-hidden">
          <div aria-hidden="true" className="h-24 bg-gradient-to-r from-brand-teal/[0.08] via-primary/[0.08] to-primary/25" />
          <div className="px-5 pb-6 sm:px-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <Avatar name={p.user.name} src={avatar} className="-mt-12 h-24 w-24 border-4 border-card bg-[hsl(var(--secondary))] text-2xl" />
              <Button asChild variant="outline"><Link href={`/portfolio/${p.portfolioSlug}`}>View portfolio <ArrowUpRight /></Link></Button>
            </div>
            <h1 className="mt-3 break-words font-display text-3xl font-medium tracking-tight">{p.user.name}</h1>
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
            {skills.length === 0 ? <p className="text-sm text-muted-foreground">No skills added yet.</p> : (
              <>
                {rated > 0 && (
                  <div className="mb-5 flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
                    <div className="relative h-36 w-36 shrink-0">
                      <svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
                        {arcs.map((l) => <circle key={l.id} cx="50" cy="50" r="44" fill="none" stroke={l.color} strokeWidth="8" pathLength={100} strokeDasharray={`${l.share - gap} ${100 - l.share + gap}`} strokeDashoffset={-l.from} />)}
                      </svg>
                      <span className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-semibold leading-none tabular-nums">{rated}</span><span className="mt-1 text-xs text-muted-foreground">{rated === 1 ? "skill" : "skills"}</span></span>
                    </div>
                    <ul className="w-full min-w-0 space-y-2">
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

          <section aria-labelledby="badges" className="panel p-5 sm:p-7">
            <Heading icon={Trophy} id="badges">Badges and certificates</Heading>
            {badges.length === 0 ? <p className="text-sm text-muted-foreground">Certificates, completed internships and achievements appear here.</p> : (
              <ul className="space-y-4">
                {badges.map(({ key, icon: Icon, title, sub, href }) => (
                  <li key={key} className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-teal/10 text-brand-teal"><Icon aria-hidden="true" className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      {href && /^https?:\/\//i.test(href) ? <a href={href} target="_blank" rel="noreferrer" className="break-words text-sm font-medium hover:underline">{title}</a> : <div className="break-words text-sm font-medium">{title}</div>}
                      <div className="break-words text-xs text-muted-foreground">{sub}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <ActivityCalendar activity={profileActivity(p, today)} today={today} />
        <p className="pt-4 text-center text-xs text-muted-foreground">Public profile on <Link href="/" className="font-medium text-primary hover:underline">Logixa</Link></p>
      </main>
    </div>
  );
}

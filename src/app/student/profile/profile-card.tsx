import Link from "next/link";
import { Globe } from "lucide-react";
import type { StudentProfile } from "@prisma/client";
import { LinkIcon } from "@/components/app/link-icon";
import { profileLinks } from "@/lib/profile-links";
import { cn, formatDate, initials } from "@/lib/utils";
import { EditDialog } from "./edit-dialog";
import { PersonalForm } from "./forms";
import { PhotoButton } from "./uploads";

function age(dob: Date) {
  const now = new Date();
  return now.getFullYear() - dob.getFullYear() - (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
}

/**
 * The student's card: name, degree, links, photo and headline (My Profile and the dashboard).
 * `plain` is the profile as JSON, for the edit form. `linksHref` is where a missing link is added.
 */
export function ProfileCard({ p, name, avatar, plain, linksHref, className }: {
  p: StudentProfile & { college: { name: string } | null }; name: string; avatar: string | null; plain: unknown; linksHref: string; className?: string;
}) {
  const links = profileLinks(p);
  const institution = p.college?.name ?? p.collegeName;
  const years = Number(p.totalExperienceYears ?? 0);
  const who = [p.gender, p.dateOfBirth && `${age(p.dateOfBirth)} years`].filter(Boolean).join(", ");
  return (
    <div className={cn("panel flex flex-col p-2", className)}>
      <div className="relative flex min-h-[13.5rem] flex-1 overflow-hidden rounded-[1.4rem] bg-secondary/80">
        <div className="relative z-10 flex min-w-0 flex-1 flex-col p-5">
          <h2 className="break-words font-display text-[1.9rem] font-medium leading-[1.1] tracking-tight">{name}</h2>
          {who && <p className="mt-1 text-xs text-muted-foreground">{who}</p>}
          {p.degree && <span className="mt-3 w-fit max-w-full truncate rounded-full bg-card px-3 py-1.5 text-xs font-medium shadow-sm">{p.degree}{p.branch ? ` · ${p.branch}` : ""}</span>}
          {/* All five sites: the student's links in colour, the others greyed out and opening the Links form. */}
          <ul aria-label="Links" className="mt-3 flex flex-wrap gap-2">
            {links.map(({ id, label, url }) => (
              <li key={id}>
                {url
                  ? <a href={url} target="_blank" rel="noreferrer" aria-label={label} title={label} className="flex h-8 w-8 items-center justify-center rounded-full bg-card shadow-sm transition-transform hover:scale-105"><LinkIcon id={id} className="h-4 w-4" /></a>
                  : <Link href={linksHref} data-open-form="" aria-label={`Add your ${label} link`} title={`Add your ${label} link`} className="group/link flex h-8 w-8 items-center justify-center rounded-full bg-card/60"><LinkIcon id={id} className="h-4 w-4 opacity-30 grayscale transition-opacity group-hover/link:opacity-60" /></Link>}
              </li>
            ))}
          </ul>
          {institution && <p className="mt-auto pt-3 text-xs text-muted-foreground">{institution}</p>}
        </div>
        <div aria-hidden="true" className="ml-5 w-[8.5rem] shrink-0" />
        <div className="absolute bottom-[10px] right-[10px] top-[10px] w-[8.5rem] overflow-hidden rounded-[1.4rem] bg-primary/10">
          {avatar
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={avatar} alt={name} className="h-full w-full object-cover" />
            : <span className="flex h-full w-full items-center justify-center font-display text-4xl font-semibold text-primary">{initials(name)}</span>}
          <PhotoButton hasPhoto={!!avatar} avatarUrl={avatar} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-4">
        <div className="min-w-0">
          {p.headline ? <div className="truncate font-medium">{p.headline}</div> : <div className="font-medium leading-snug text-muted-foreground">Add your professional headline</div>}
          <div className="text-xs text-muted-foreground">{years > 0 ? `${years} year${years === 1 ? "" : "s"} of experience` : "Fresher"} · Last updated: {formatDate(p.updatedAt)}</div>
        </div>
        <div className="flex shrink-0 gap-2">
          <EditDialog title="Personal details" iconOnly wide><PersonalForm p={plain} /></EditDialog>
          <Link href="/student/portfolio" aria-label="Public portfolio" title="Public portfolio" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-teal text-white shadow-sm transition-transform hover:scale-105"><Globe className="h-4 w-4" /></Link>
        </div>
      </div>
    </div>
  );
}

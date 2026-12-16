import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { BadgeCheck, CalendarClock, Sparkles } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";
import { SITE_BRAND } from "@/lib/brand";
import { SITE_IMAGES } from "@/lib/site-images";
import { Logo } from "@/components/brand/logo";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, template: `%s · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: SITE_BRAND.name, description: SITE_BRAND.description },
};

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  if (actor && actor.status !== "SUSPENDED") redirect(actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding");
  const photo = SITE_IMAGES.hero;
  return (
    <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
      <div className="flex flex-col rounded-[2rem] bg-card px-6 py-6 shadow-sm ring-1 ring-black/[0.04] sm:px-10">
        <Logo brand="site" />
        <div className="flex flex-1 items-center justify-center py-10">
          <main id="main" className="w-full max-w-xl">{children}</main>
        </div>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} {SITE_BRAND.name} · {SITE_BRAND.tagline}</p>
      </div>

      {/* Photo panel with a few floating product cards. It is pinned to the viewport height so a long
          form (sign-up, or any form at a high zoom level) scrolls beside it instead of stretching it. */}
      <aside aria-hidden="true" className="relative hidden overflow-hidden rounded-[2rem] bg-primary lg:sticky lg:top-3 lg:block lg:h-[calc(100dvh-1.5rem)] lg:min-h-[32rem]">
        <Image src={photo.src} alt="" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/30 to-transparent" />
        <div className="absolute left-8 top-8 flex animate-float items-center gap-3 rounded-full bg-card/95 py-2 pl-2 pr-5 shadow-xl backdrop-blur">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-teal text-white"><Sparkles className="h-5 w-5" /></span>
          <div><div className="font-display text-lg font-semibold leading-none">96%</div><div className="text-xs text-muted-foreground">Job match</div></div>
        </div>
        <div className="absolute right-8 top-36 flex animate-float items-center gap-3 rounded-2xl bg-card/95 p-3 pr-5 shadow-xl backdrop-blur [animation-delay:-3s]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white"><CalendarClock className="h-5 w-5" /></span>
          <div><div className="text-sm font-semibold">Interview scheduled</div><div className="text-xs text-muted-foreground">Round 1 · Tomorrow, 10:30 AM</div></div>
        </div>
        <div className="absolute inset-x-8 bottom-8 text-white">
          <div className="mb-5 flex flex-wrap gap-2">
            {["Applied", "Shortlisted", "Interview", "Offer"].map((s, i) => (
              <span key={s} className={i === 3 ? "flex items-center gap-1.5 rounded-full bg-brand-teal px-3.5 py-1.5 text-sm font-medium" : "rounded-full bg-white/15 px-3.5 py-1.5 text-sm backdrop-blur"}>
                {i === 3 && <BadgeCheck className="h-4 w-4" />}{s}
              </span>
            ))}
          </div>
          <h2 className="max-w-md font-display text-4xl font-medium leading-tight tracking-tight">From Classroom to Career.</h2>
          <p className="mt-3 max-w-md text-white/80">A connected ecosystem for education, skill development and employment.</p>
        </div>
      </aside>
    </div>
  );
}

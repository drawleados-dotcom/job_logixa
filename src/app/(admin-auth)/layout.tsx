import type { Metadata } from "next";
import Image from "next/image";
import { SITE_BRAND } from "@/lib/brand";
import { SITE_IMAGES } from "@/lib/site-images";
import { Logo } from "@/components/brand/logo";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, template: `%s · ${SITE_BRAND.name}` },
  description: SITE_BRAND.description,
};

/** The administrators' sign-in: a photo band that fades into the page, with the form centred under it. */
export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#fafaff]">
      <div className="relative h-[clamp(190px,36vh,360px)] w-full shrink-0 overflow-hidden">
        <Image src={SITE_IMAGES.corporateTeam.src} alt="" fill priority sizes="100vw" className="object-cover object-[50%_42%]" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-[#fafaff]/25 via-50% to-[#fafaff]" />
      </div>
      <div className="absolute left-4 top-4 rounded-2xl bg-white/90 px-3.5 py-2 shadow-sm backdrop-blur sm:left-8 sm:top-6"><Logo /></div>
      <main id="main" className="relative mx-auto -mt-7 w-full max-w-[482px] flex-1 px-4 pb-10">{children}</main>
      <p className="px-4 pb-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {SITE_BRAND.name} · {SITE_BRAND.tagline}</p>
    </div>
  );
}

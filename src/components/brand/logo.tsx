import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BRAND, SITE_BRAND } from "@/lib/brand";

/** The "LX" mark from the Logixa logo (transparent background). */
export function LogoMark({ className, priority }: { className?: string; priority?: boolean }) {
  return <Image src="/brand/logixa-mark.png" alt="" width={512} height={354} priority={priority} className={cn("h-7 w-auto", className)} />;
}

/**
 * Mark + "Logixa" name, or "Talentsphere" on the public website (`brand="site"`). `tone="dark"` is for dark backgrounds (portal sidebar, auth panel):
 * the mark sits on a white tile and the name is white.
 */
export function Logo({ href = "/", tone = "light", className, sub, brand = "app" }: { href?: string | null; tone?: "light" | "dark"; className?: string; sub?: string; brand?: "app" | "site" }) {
  const name = brand === "site" ? SITE_BRAND.name : BRAND.name;
  const body = (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className={cn("flex shrink-0 items-center justify-center", tone === "dark" && "rounded-2xl bg-white px-1.5 py-1")}>
        <LogoMark className={tone === "dark" ? "h-6" : "h-8"} priority />
      </span>
      <span className="leading-tight">
        <span data-wordmark className={cn("block font-[family-name:var(--font-inter)] text-lg font-extrabold tracking-tight", tone === "dark" ? "text-white" : "text-brand-navy")}>
          {brand === "site" ? <>TALENT<span className="text-brand-teal">SPHERE</span></> : <>LOGI<span className="text-brand-teal">X</span>A</>}
        </span>
        {sub && <span className={cn("block text-[11px] font-medium", tone === "dark" ? "text-sidebar-muted" : "text-muted-foreground")}>{sub}</span>}
      </span>
      <span className="sr-only">{name}</span>
    </span>
  );
  return href ? <Link href={href} aria-label={`${name} home`}>{body}</Link> : body;
}

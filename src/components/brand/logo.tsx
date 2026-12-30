import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

/** The "LX" mark from the Logixa logo (transparent background). */
export function LogoMark({ className, priority }: { className?: string; priority?: boolean }) {
  return <Image src="/brand/logixa-mark.png" alt="" width={512} height={354} priority={priority} className={cn("h-7 w-auto", className)} />;
}

/** The Talentsphere mark, five linked circles (transparent background): the website's header and footer. */
function SphereMark({ className }: { className?: string }) {
  return <Image src="/brand/talentsphere-mark.png" alt="" width={512} height={392} priority className={cn("w-auto", className)} />;
}

/**
 * Mark + "Talentsphere" name, on the website and in the portals. `tone="dark"` is for dark backgrounds (portal sidebar, auth panel):
 * the mark sits on a white tile and the name is white. `mark="sphere"` is the website's own mark; the others show LX.
 */
export function Logo({ href = "/", tone = "light", mark = "lx", className, sub }: { href?: string | null; tone?: "light" | "dark"; mark?: "lx" | "sphere"; className?: string; sub?: string }) {
  const name = BRAND.name;
  const body = (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className={cn("flex shrink-0 items-center justify-center", tone === "dark" && "rounded-2xl bg-white px-1.5 py-1")}>
        {mark === "sphere" ? <SphereMark className={tone === "dark" ? "h-7" : "h-9"} /> : <LogoMark className={tone === "dark" ? "h-6" : "h-8"} priority />}
      </span>
      <span className="leading-tight">
        <span data-wordmark className={cn("block font-[family-name:var(--font-inter)] text-lg font-extrabold tracking-tight", tone === "dark" ? "text-white" : "text-brand-navy")}>
          TALENT<span className="text-brand-teal">SPHERE</span>
        </span>
        {sub && <span className={cn("block text-[11px] font-medium", tone === "dark" ? "text-sidebar-muted" : "text-muted-foreground")}>{sub}</span>}
      </span>
      <span className="sr-only">{name}</span>
    </span>
  );
  return href ? <Link href={href} aria-label={`${name} home`}>{body}</Link> : body;
}

"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { DEMO_PATH } from "./demo-page";
import s from "./demo.module.css";

const MENU: [href: string, name: string][] = [["#home", "Home"], ["#who", "Ecosystem"], ["#solutions", "Solutions"], ["#how", "How It Works"], ["/contact", "Contact Us"]];

/** /home-demo's own header: menu, sign in (or the dashboard) and "Get started". */
function DemoHeader({ dashboard }: { dashboard: string | null }) {
  const [open, setOpen] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const close = () => setOpen(false);
  const account = dashboard ? "My dashboard" : "Sign in";
  return (
    <header className={s.top}>
      <a href="#main" className={s.skip}>Skip to content</a>
      <div className={`${s.wrap} ${s.bar}`}>
        <Logo mark="sphere" href="#home" />
        <nav id="demo-nav" aria-label="Main" className={`${s.nav} ${open ? s.open : ""}`}>
          {MENU.map(([href, name]) => <Link key={href} href={href} onClick={close}>{name}</Link>)}
          <Link href="#portals" onClick={close} className={s.phoneOnly}>Get started</Link>
          <Link href={dashboard ?? "/login"} onClick={close} className={s.narrowOnly}>{account}</Link>
        </nav>
        <Link href={dashboard ?? "/login"} className={s.signIn}>{account}</Link>
        <Link href="#portals" className={`${s.btn} ${s.inkBtn}`}>Get started<i><ArrowRight aria-hidden="true" /></i></Link>
        <button ref={button} type="button" className={s.menu} aria-expanded={open} aria-controls="demo-nav" onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      </div>
    </header>
  );
}

/** The site's header (children), or /home-demo's own on that page. */
export function HeaderSpot({ dashboard, children }: { dashboard: string | null; children: React.ReactNode }) {
  return usePathname() === DEMO_PATH ? <DemoHeader dashboard={dashboard} /> : children;
}

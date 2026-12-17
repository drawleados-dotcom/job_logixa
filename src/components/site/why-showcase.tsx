"use client";
import * as React from "react";
import { Handshake, Network, Rocket, Sparkles, TrendingUp, UserRoundSearch, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { network: Network, sparkles: Sparkles, rocket: Rocket, handshake: Handshake, search: UserRoundSearch, trend: TrendingUp } satisfies Record<string, LucideIcon>;

/** Badge colours: ring gradient, soft glow behind the badge, and the icon's gradient stroke. */
const TONES = {
  violet: { ring: "from-violet-200 via-fuchsia-400 to-violet-600", glow: "bg-violet-400/45", stops: ["#ddd6fe", "#a855f7"] },
  amber: { ring: "from-amber-100 via-amber-400 to-orange-500", glow: "bg-amber-300/50", stops: ["#fef3c7", "#f59e0b"] },
  sky: { ring: "from-sky-100 via-sky-400 to-blue-600", glow: "bg-sky-400/45", stops: ["#e0f2fe", "#38bdf8"] },
  emerald: { ring: "from-emerald-100 via-emerald-400 to-teal-600", glow: "bg-emerald-400/45", stops: ["#d1fae5", "#34d399"] },
  rose: { ring: "from-rose-100 via-rose-400 to-pink-600", glow: "bg-rose-400/40", stops: ["#ffe4e6", "#fb7185"] },
  indigo: { ring: "from-indigo-100 via-indigo-400 to-indigo-700", glow: "bg-indigo-400/45", stops: ["#e0e7ff", "#818cf8"] },
} as const;

export type Reason = { t: string; d: string; icon: keyof typeof ICONS; tone: keyof typeof TONES };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Why Choose Us: the intro stays pinned on the left (large screens) while the reasons scroll past on the right.
 * The reason in the middle of the screen is highlighted and counted in the progress bar.
 */
export function WhyShowcase({ intro, items }: { intro: React.ReactNode; items: Reason[] }) {
  const [active, setActive] = React.useState(0);
  const list = React.useRef<HTMLOListElement>(null);

  React.useEffect(() => {
    const els = list.current ? Array.from(list.current.children) : [];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: "-45% 0px -45% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="grid gap-12 lg:grid-cols-[5fr_7fr] lg:gap-20">
      {/* Gradients for the icon strokes (user space, so straight lines keep their colour). */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          {Object.entries(TONES).map(([k, v]) => (
            <linearGradient key={k} id={`why-${k}`} gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
              <stop offset="0" stopColor={v.stops[0]} />
              <stop offset="1" stopColor={v.stops[1]} />
            </linearGradient>
          ))}
        </defs>
      </svg>

      <div className="lg:sticky lg:top-32 lg:self-start">
        {intro}
        <div className="mt-12 hidden max-w-xs items-center gap-4 lg:flex" aria-hidden="true">
          <span className="font-display text-sm font-semibold tabular-nums">{pad(active + 1)}</span>
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-primary/10">
            <span className="block h-full rounded-full bg-gradient-to-r from-brand-teal to-primary transition-[width] duration-500" style={{ width: `${((active + 1) / items.length) * 100}%` }} />
          </span>
          <span className="text-sm tabular-nums text-muted-foreground">{pad(items.length)}</span>
        </div>
      </div>

      <ol ref={list} className="space-y-5">
        {items.map((r, i) => {
          const Icon = ICONS[r.icon];
          const tone = TONES[r.tone];
          return (
            <li key={r.t} data-i={i} className={cn(
              "relative isolate flex flex-col gap-7 overflow-hidden rounded-[28px] bg-white/60 p-7 shadow-[0_30px_60px_-42px_rgba(76,29,149,0.45)] ring-1 ring-white backdrop-blur-xl transition-[transform,background-color,box-shadow] duration-500 sm:flex-row sm:items-center sm:gap-9 sm:p-9",
              i === active ? "lg:-translate-y-0.5 lg:bg-white/80 lg:shadow-[0_34px_70px_-40px_rgba(76,29,149,0.55)]" : "lg:scale-[0.985]",
            )}>
              <span aria-hidden="true" className="absolute right-0 top-0 -z-10 h-44 w-64 bg-[linear-gradient(rgba(76,29,149,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(76,29,149,0.07)_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:radial-gradient(100%_100%_at_100%_0%,black,transparent_75%)]" />
              <div className="relative shrink-0 self-start sm:self-auto">
                <span aria-hidden="true" className={`absolute inset-3 -z-10 rounded-full blur-2xl ${tone.glow}`} />
                <div className={`rounded-full bg-gradient-to-br p-[3px] shadow-[0_16px_32px_-14px_rgba(0,0,0,0.55)] ${tone.ring}`}>
                  <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full ring-1 ring-inset ring-white/10 bg-[radial-gradient(circle_at_35%_28%,#2d3148,#07080f_68%)]">
                    <span aria-hidden="true" className="absolute -left-5 -top-7 h-16 w-28 -rotate-[20deg] rounded-full bg-white/[0.12] blur-md" />
                    <Icon aria-hidden="true" className="relative h-[52px] w-[52px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" stroke={`url(#why-${r.tone})`} strokeWidth={1.9} />
                  </div>
                </div>
              </div>
              <div className={cn("transition-opacity duration-500", i === active ? "lg:opacity-100" : "lg:opacity-55")}>
                <p className="text-xs font-semibold tracking-[0.25em] text-muted-foreground">{pad(i + 1)}</p>
                <h3 className="mt-1.5 text-2xl font-semibold tracking-tight">{r.t}</h3>
                <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground">{r.d}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

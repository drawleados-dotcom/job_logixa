"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { TREND_RANGES, type TrendRangeKey } from "@/lib/periods";

/** The dashboard's period, kept in the address (?range=). The figures stay on screen, dimmed, until the new ones arrive. */
export function PeriodSelect({ value, basePath }: { value: TrendRangeKey; basePath: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div aria-busy={pending} className={cn("w-44 transition-opacity", pending && "opacity-60")}>
      <NativeSelect aria-label="Period" value={value} className="h-10 rounded-full px-4"
        onChange={(e) => { const range = e.target.value; start(() => router.replace(range === "1m" ? basePath : `${basePath}?range=${range}`, { scroll: false })); }}>
        {TREND_RANGES.map((r) => <option key={r.key} value={r.key}>{r.option}</option>)}
      </NativeSelect>
    </div>
  );
}

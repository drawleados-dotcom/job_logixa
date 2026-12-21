"use client";
import { NativeSelect } from "@/components/ui/input";
import { useOpenInPage } from "./in-page";
import { TREND_RANGES, type TrendRangeKey } from "@/lib/periods";

/** The dashboard's period, kept in the address (?range=). The figures stay on screen, dimmed, until the new ones arrive. */
export function PeriodSelect({ value, basePath }: { value: TrendRangeKey; basePath: string }) {
  const open = useOpenInPage();
  return (
    <div className="w-44">
      <NativeSelect aria-label="Period" value={value} className="h-10 rounded-full px-4"
        onChange={(e) => { const range = e.target.value; open(range === "1m" ? basePath : `${basePath}?range=${range}`, { replace: true }); }}>
        {TREND_RANGES.map((r) => <option key={r.key} value={r.key}>{r.option}</option>)}
      </NativeSelect>
    </div>
  );
}

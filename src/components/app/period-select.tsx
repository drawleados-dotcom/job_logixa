"use client";
import { NativeSelect } from "@/components/ui/input";
import { useOpenInPage } from "./in-page";
import { TREND_RANGES, type TrendRangeKey } from "@/lib/periods";

/** The dashboard's period, kept in the address (?range=). The figures stay on screen, dimmed, until the new ones arrive. */
export function PeriodSelect({ value, basePath, standard = "1m", labels }: {
  value: TrendRangeKey; basePath: string;
  /** The period without ?range= in the address. */ standard?: TrendRangeKey;
  /** Other words for some of the periods. */ labels?: Partial<Record<TrendRangeKey, string>>;
}) {
  const open = useOpenInPage();
  return (
    <div className="w-44">
      <NativeSelect aria-label="Period" value={value} className="h-10 rounded-full px-4"
        onChange={(e) => { const range = e.target.value; open(range === standard ? basePath : `${basePath}?range=${range}`, { replace: true }); }}>
        {TREND_RANGES.map((r) => <option key={r.key} value={r.key}>{labels?.[r.key] ?? r.option}</option>)}
      </NativeSelect>
    </div>
  );
}

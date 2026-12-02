import { METRIC_DEFINITIONS } from "@/lib/metrics";

/** Collapsible glossary of report metrics. */
export function MetricDefinitions({ only }: { only?: string[] }) {
  const items = only ? METRIC_DEFINITIONS.filter((m) => only.includes(m.term)) : METRIC_DEFINITIONS;
  return (
    <details className="rounded-3xl border border-black/[0.05] bg-card p-4 text-sm">
      <summary className="cursor-pointer font-medium">How these numbers are defined</summary>
      <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {items.map((m) => <div key={m.term}><dt className="font-medium">{m.term}</dt><dd className="text-muted-foreground">{m.definition}</dd></div>)}
      </dl>
    </details>
  );
}

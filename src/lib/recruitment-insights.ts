import type { Bottleneck } from "./bottlenecks";

/** One finding on the Analytics page, in the portal's status colours. */
export type Insight = { tone: "success" | "warning" | "destructive"; title: string; text: string; href?: string };

type Analytics = {
  total: number;
  funnel: { applied: number; screening: number; interviewed: number; offered: number; hired: number };
  avgTimeToHire: number | null;
  offersSent: number;
  offersAccepted: number;
  rates: { offersAccepted: number };
};

/** Fewer records than this say nothing about a rate. */
const MIN_RECORDS = 5;

/** What stands out in the selected period: the biggest drop in the funnel, speed and offer acceptance. */
export function performanceInsights(a: Analytics): Insight[] {
  const out: Insight[] = [];
  if (a.total < MIN_RECORDS) return out;
  const steps = [
    { from: "applied", to: "screened", a: a.funnel.applied, b: a.funnel.screening },
    { from: "screened", to: "interviewed", a: a.funnel.screening, b: a.funnel.interviewed },
    { from: "interviewed", to: "sent an offer", a: a.funnel.interviewed, b: a.funnel.offered },
  ].filter((s) => s.a >= MIN_RECORDS).map((s) => ({ ...s, kept: Math.round((s.b / s.a) * 100) }));
  const worst = [...steps].sort((x, y) => x.kept - y.kept)[0];
  if (worst) {
    out.push({
      tone: worst.kept < 20 ? "destructive" : worst.kept < 50 ? "warning" : "success", title: worst.kept < 50 ? "Largest drop in the funnel" : "Candidates progress steadily",
      text: `${worst.kept}% of ${worst.from} candidates were ${worst.to} (${worst.b} of ${worst.a}).`,
    });
  }
  if (a.avgTimeToHire != null) {
    out.push({ tone: a.avgTimeToHire <= 30 ? "success" : a.avgTimeToHire <= 45 ? "warning" : "destructive", title: "Time to hire", text: `Candidates are hired ${a.avgTimeToHire} ${a.avgTimeToHire === 1 ? "day" : "days"} after applying, on average.` });
  }
  if (a.offersSent > 0) {
    out.push({
      tone: a.offersSent < MIN_RECORDS || a.rates.offersAccepted >= 70 ? "success" : a.rates.offersAccepted >= 50 ? "warning" : "destructive",
      title: "Offer acceptance", text: `${a.offersAccepted} of ${a.offersSent} ${a.offersSent === 1 ? "offer" : "offers"} sent in this period ${a.offersAccepted === 1 ? "was" : "were"} accepted.`,
    });
  }
  return out;
}

/** The bottlenecks that need action now, the highest overdue rate first. */
export function bottleneckInsights(list: Pick<Bottleneck, "kind" | "title" | "severity" | "rate" | "overdue" | "active" | "recommendation">[]): Insight[] {
  return list.filter((b) => b.overdue > 0).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)).map((b) => ({
    tone: b.severity === "Critical" ? "destructive" : b.severity === "Healthy" ? "success" : "warning",
    title: b.title, text: `${b.overdue} of ${b.active} overdue (${b.rate}%). ${b.recommendation}`, href: `/company/bottlenecks#${b.kind}`,
  }));
}

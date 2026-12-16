/**
 * The profile strength percentage in a ring: the completed part in green, the rest in red. The green
 * sweeps round to the percentage when the page opens, and on from there when the profile improves.
 */
export function StrengthRing({ percent }: { percent: number }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="relative h-20 w-20 shrink-0">
      {/* Flat ends, not round ones: those would cover a small red part completely. */}
      <svg viewBox="0 0 80 80" aria-hidden="true" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r="36.5" fill="none" strokeWidth="7" className="stroke-destructive" />
        {p > 0 && <circle cx="40" cy="40" r="36.5" fill="none" strokeWidth="7" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: 100 - p }} className="animate-ring stroke-success" />}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-semibold tabular-nums leading-none">{percent}%</span>
    </div>
  );
}
